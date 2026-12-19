import Foundation
import Network

public protocol CarCastServerDelegate: AnyObject {
    func serverHostInfo() -> HostInfo
    func serverDidReceiveClientJoin(clientId: UUID, wantAudio: Bool)
    func serverDidReceiveClientLeave(clientId: UUID)
    func serverDidReceiveRtcAnswer(clientId: UUID, sessionId: Int, sdpType: String, sdp: String)
    func serverDidReceiveRtcIce(clientId: UUID, sessionId: Int, candidate: String, sdpMid: String?, sdpMLineIndex: Int32)
    func serverDidReceiveControl(clientId: UUID, payload: ControlPayload)
    func serverDidUpdateClientCount(_ count: Int)
    func serverDidUpdatePortalConfig(_ config: PortalConfig)
}

public final class LocalHttpWsServer {
    private let queue = DispatchQueue(label: "com.carcast.httpws", qos: .userInitiated)
    private var listener: NWListener?
    private let configStore: ConfigStore
    private let webRootURL: URL
    private let securityGuard = SecurityGuard()
    public weak var delegate: CarCastServerDelegate?

    private final class WsClient {
        let id = UUID()
        let connection: NWConnection
        var buffer = Data()
        var wantAudio = false

        init(connection: NWConnection) {
            self.connection = connection
        }
    }

    private var wsClients: [UUID: WsClient] = [:]
    public private(set) var isRunning = false
    public private(set) var port: UInt16 = 8889

    public init(configStore: ConfigStore, webRootURL: URL) {
        self.configStore = configStore
        self.webRootURL = webRootURL
    }

    public func start(port: UInt16) throws {
        stop()
        guard let nwPort = NWEndpoint.Port(rawValue: port) else {
            throw NSError(domain: "CarCastServer", code: -1, userInfo: [NSLocalizedDescriptionKey: "Invalid port \(port)"])
        }
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let newListener = try NWListener(using: params, on: nwPort)
        self.port = port

        newListener.newConnectionHandler = { [weak self] conn in
            self?.handleNewConnection(conn)
        }
        newListener.stateUpdateHandler = { [weak self] state in
            if case .ready = state {
                self?.isRunning = true
            } else if case .failed = state {
                self?.isRunning = false
            }
        }
        newListener.start(queue: queue)
        self.listener = newListener
        self.isRunning = true
    }

    public func stop() {
        listener?.cancel()
        listener = nil
        isRunning = false
        queue.async { [weak self] in
            guard let self else { return }
            for client in self.wsClients.values {
                client.connection.cancel()
            }
            self.wsClients.removeAll()
            self.delegate?.serverDidUpdateClientCount(0)
        }
    }

    public func connectedClientCount() -> Int {
        queue.sync { wsClients.count }
    }

    public func sendJson(_ dict: [String: Any], to clientId: UUID) {
        guard let data = try? JSONSerialization.data(withJSONObject: dict) else { return }
        let frame = HttpHelpers.encodeWebSocketFrame(opcode: 0x1, payload: data)
        queue.async { [weak self] in
            self?.wsClients[clientId]?.connection.send(content: frame, completion: .idempotent)
        }
    }

    public func broadcastJson(_ dict: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: dict) else { return }
        let frame = HttpHelpers.encodeWebSocketFrame(opcode: 0x1, payload: data)
        queue.async { [weak self] in
            guard let self else { return }
            for client in self.wsClients.values {
                client.connection.send(content: frame, completion: .idempotent)
            }
        }
    }

    public func broadcastAudioPcm(_ pcmData: Data) {
        let frame = HttpHelpers.encodeWebSocketFrame(opcode: 0x2, payload: pcmData)
        queue.async { [weak self] in
            guard let self else { return }
            for client in self.wsClients.values where client.wantAudio {
                client.connection.send(content: frame, completion: .idempotent)
            }
        }
    }

    private func handleNewConnection(_ conn: NWConnection) {
        conn.start(queue: queue)
        receiveHttp(conn, accumulated: Data())
    }

    private func receiveHttp(_ conn: NWConnection, accumulated: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if error != nil || (isComplete && (data == nil || data!.isEmpty)) {
                conn.cancel()
                return
            }
            var next = accumulated
            if let chunk = data { next.append(chunk) }

            let sep = Data("\r\n\r\n".utf8)
            guard let headerEnd = next.range(of: sep) else {
                if next.count > 1_048_576 {
                    conn.cancel()
                } else {
                    self.receiveHttp(conn, accumulated: next)
                }
                return
            }

            guard let req = HttpHelpers.parseRequest(next) else {
                self.sendSimpleResponse(conn, status: "400 Bad Request", contentType: "text/plain", body: Data("Bad Request".utf8))
                return
            }

            let contentLength = Int(req.headers["content-length"] ?? "0") ?? 0
            let receivedBodyLen = next.count - headerEnd.upperBound
            if receivedBodyLen < contentLength {
                self.receiveHttp(conn, accumulated: next)
                return
            }

            if req.path == "/ws", req.headers["upgrade"]?.lowercased() == "websocket",
               let wsKey = req.headers["sec-websocket-key"] {
                if !SecurityGuard.isOriginAllowed(originHeader: req.headers["origin"], hostHeader: req.headers["host"]) {
                    self.sendSimpleResponse(conn, status: "403 Forbidden", contentType: "text/plain", body: Data("Origin not allowed".utf8))
                    return
                }
                let prefs = self.configStore.load()
                if prefs.pinEnabled {
                    let provided = self.extractPin(from: req) ?? ""
                    if !SecurityGuard.constantTimeEquals(provided, prefs.accessPin) {
                        self.sendSimpleResponse(conn, status: "401 Unauthorized", contentType: "application/json", body: Data("{\"error\":\"pin_required\"}".utf8))
                        return
                    }
                }
                self.upgradeToWebSocket(conn, clientKey: wsKey)
                return
            }

            self.routeHttpRequest(conn, req: req)
        }
    }

    private func extractPin(from req: HttpRequest) -> String? {
        if let h = req.headers["x-carcast-pin"]?.trimmingCharacters(in: .whitespacesAndNewlines), !h.isEmpty {
            return h
        }
        if let q = req.query["pin"]?.trimmingCharacters(in: .whitespacesAndNewlines), !q.isEmpty {
            return q
        }
        if let cookie = req.headers["cookie"] {
            for part in cookie.split(separator: ";") {
                let kv = part.trimmingCharacters(in: .whitespaces).split(separator: "=", maxSplits: 1)
                if kv.count == 2 && kv[0] == "carcast_pin" {
                    let v = String(kv[1]).trimmingCharacters(in: .whitespacesAndNewlines)
                    if !v.isEmpty { return v }
                }
            }
        }
        return nil
    }

    private func clientKey(for conn: NWConnection) -> String {
        if case .hostPort(let host, _) = conn.endpoint {
            return "\(host)"
        }
        return "local"
    }

    private func ensureAuthorized(_ conn: NWConnection, req: HttpRequest, prefs: AppPreferences) -> Bool {
        guard prefs.pinEnabled else { return true }
        if let provided = extractPin(from: req), SecurityGuard.constantTimeEquals(provided, prefs.accessPin) {
            return true
        }
        sendSimpleResponse(
            conn,
            status: "401 Unauthorized",
            contentType: "application/json; charset=utf-8",
            body: Data("{\"error\":\"pin_required\",\"pinRequired\":true}".utf8)
        )
        return false
    }

    private func routeHttpRequest(_ conn: NWConnection, req: HttpRequest) {
        let prefs = configStore.load()

        switch (req.method, req.path) {
        case ("GET", "/api/auth/status"):
            let authed = !prefs.pinEnabled || SecurityGuard.constantTimeEquals(extractPin(from: req) ?? "", prefs.accessPin)
            let locked = securityGuard.lockRemainingSeconds(clientKey: clientKey(for: conn))
            let json = "{\"pinRequired\":\(prefs.pinEnabled),\"authenticated\":\(authed),\"lockedSeconds\":\(locked),\"version\":\"\(AppMeta.versionName)\",\"platform\":\"macos\"}"
            sendSimpleResponse(conn, status: "200 OK", contentType: "application/json; charset=utf-8", body: Data(json.utf8))

        case ("POST", "/api/auth/verify"):
            if !prefs.pinEnabled {
                sendSimpleResponse(conn, status: "200 OK", contentType: "application/json; charset=utf-8", body: Data("{\"ok\":true}".utf8))
                return
            }
            let bodyPin = (try? JSONSerialization.jsonObject(with: req.body) as? [String: Any])?["pin"] as? String
            let provided = bodyPin ?? extractPin(from: req)
            switch securityGuard.verifyPin(clientKey: clientKey(for: conn), providedPin: provided, expectedPin: prefs.accessPin) {
            case .allowed:
                sendSimpleResponse(
                    conn,
                    status: "200 OK",
                    contentType: "application/json; charset=utf-8",
                    body: Data("{\"ok\":true}".utf8),
                    extraHeaders: "Set-Cookie: carcast_pin=\(prefs.accessPin); Path=/; SameSite=Strict\r\n"
                )
            case .denied(let remaining):
                let body = "{\"ok\":false,\"error\":\"安全码错误\",\"remainingAttempts\":\(remaining)}"
                sendSimpleResponse(conn, status: "401 Unauthorized", contentType: "application/json; charset=utf-8", body: Data(body.utf8))
            case .locked(let secs):
                let body = "{\"ok\":false,\"error\":\"尝试次数过多，请稍后再试\",\"lockedSeconds\":\(secs)}"
                sendSimpleResponse(conn, status: "429 Too Many Requests", contentType: "application/json; charset=utf-8", body: Data(body.utf8))
            }

        case ("GET", "/api/info"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            let info = delegate?.serverHostInfo() ?? HostInfo(
                deviceName: Host.current().localizedName ?? "Mac",
                port: port,
                ips: NetworkUtils.localIPv4Addresses(),
                casting: false,
                audioEnabled: true,
                controlEnabled: false,
                sourceName: "",
                customSiteConfigured: prefs.customSiteDir != nil,
                wallpaperConfigured: prefs.wallpaperConfigured && configStore.hasWallpaperFile,
                connectedClients: wsClients.count,
                pinRequired: prefs.pinEnabled
            )
            sendJsonResponse(conn, value: info)

        case ("GET", "/api/config"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            sendJsonResponse(conn, value: prefs.portalConfig)

        case ("PUT", "/api/config"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            if let updated = try? JSONDecoder().decode(PortalConfig.self, from: req.body) {
                configStore.updatePortalConfig(updated)
                delegate?.serverDidUpdatePortalConfig(updated)
                if let cfgObj = try? JSONSerialization.jsonObject(with: JSONEncoder().encode(updated)) {
                    broadcastJson(["type": "config_updated", "config": cfgObj])
                }
                sendJsonResponse(conn, value: updated)
            } else {
                sendSimpleResponse(conn, status: "400 Bad Request", contentType: "application/json", body: Data("{\"error\":\"invalid config\"}".utf8))
            }

        case ("GET", "/api/wallpaper"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            guard let data = try? Data(contentsOf: configStore.wallpaperURL), !data.isEmpty else {
                sendSimpleResponse(conn, status: "404 Not Found", contentType: "application/json; charset=utf-8", body: Data("{\"error\":\"wallpaper not configured\"}".utf8))
                return
            }
            sendSimpleResponse(
                conn,
                status: "200 OK",
                contentType: "image/jpeg",
                body: data,
                extraHeaders: "Cache-Control: public, max-age=86400\r\n"
            )

        case ("GET", "/api/media/roots"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            let dtos = prefs.mediaRoots.map { MediaRootDTO(id: $0.id, name: $0.name) }
            sendJsonResponse(conn, value: dtos)

        case ("GET", "/api/media/list"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            handleMediaList(conn, req: req, prefs: prefs)

        case ("GET", "/api/media/stream"), ("HEAD", "/api/media/stream"):
            guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
            handleMediaStream(conn, req: req, prefs: prefs)

        case ("GET", "/"), ("HEAD", "/"):
            if prefs.portalConfig.portalMode == "custom_site",
               let dir = prefs.customSiteDir,
               let entryURL = HttpHelpers.resolveSafePath(root: URL(fileURLWithPath: dir), relativePath: prefs.portalConfig.customSiteEntry),
               FileManager.default.fileExists(atPath: entryURL.path) {
                serveFile(conn, fileURL: entryURL, req: req)
            } else {
                serveFile(conn, fileURL: webRootURL.appendingPathComponent("index.html"), req: req)
            }

        case ("GET", "/portal"), ("GET", "/cast"), ("GET", "/media"),
             ("HEAD", "/portal"), ("HEAD", "/cast"), ("HEAD", "/media"):
            serveFile(conn, fileURL: webRootURL.appendingPathComponent("index.html"), req: req)

        default:
            if req.path.hasPrefix("/custom/") {
                guard ensureAuthorized(conn, req: req, prefs: prefs) else { return }
                guard let dir = prefs.customSiteDir else {
                    sendSimpleResponse(conn, status: "404 Not Found", contentType: "text/plain; charset=utf-8", body: Data("未配置自定义静态站点目录".utf8))
                    return
                }
                let rel = String(req.path.dropFirst("/custom/".count))
                let effectiveRel = rel.isEmpty ? prefs.portalConfig.customSiteEntry : rel
                if let target = HttpHelpers.resolveSafePath(root: URL(fileURLWithPath: dir), relativePath: effectiveRel),
                   FileManager.default.fileExists(atPath: target.path) {
                    serveFile(conn, fileURL: target, req: req)
                } else {
                    sendSimpleResponse(conn, status: "404 Not Found", contentType: "text/plain", body: Data("Not Found".utf8))
                }
                return
            }

            let rel = req.path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
            if let target = HttpHelpers.resolveSafePath(root: webRootURL, relativePath: rel),
               FileManager.default.fileExists(atPath: target.path) {
                serveFile(conn, fileURL: target, req: req)
            } else {
                sendSimpleResponse(conn, status: "404 Not Found", contentType: "text/plain", body: Data("Not Found".utf8))
            }
        }
    }

    private func handleMediaList(_ conn: NWConnection, req: HttpRequest, prefs: AppPreferences) {
        let rootId = req.query["rootId"] ?? ""
        let relPath = req.query["path"] ?? ""
        guard let root = prefs.mediaRoots.first(where: { $0.id == rootId }),
              let targetDir = HttpHelpers.resolveSafePath(root: URL(fileURLWithPath: root.path), relativePath: relPath) else {
            sendSimpleResponse(conn, status: "404 Not Found", contentType: "application/json", body: Data("{\"error\":\"root not found\"}".utf8))
            return
        }

        let fm = FileManager.default
        let entries = (try? fm.contentsOfDirectory(at: targetDir, includingPropertiesForKeys: [.isDirectoryKey, .fileSizeKey], options: [.skipsHiddenFiles])) ?? []
        var items: [MediaItemDTO] = []
        for entry in entries {
            let values = try? entry.resourceValues(forKeys: [.isDirectoryKey, .fileSizeKey])
            let isDir = values?.isDirectory ?? false
            let size = Int64(values?.fileSize ?? 0)
            let name = entry.lastPathComponent
            let childRel = relPath.isEmpty ? name : "\(relPath)/\(name)"
            if isDir {
                items.append(MediaItemDTO(name: name, path: childRel, isDir: true, size: 0, kind: "dir"))
            } else {
                let kind = HttpHelpers.mediaKind(for: entry.pathExtension)
                if kind == "video" || kind == "audio" {
                    items.append(MediaItemDTO(name: name, path: childRel, isDir: false, size: size, kind: kind, mime: HttpHelpers.mimeType(for: entry)))
                }
            }
        }
        items.sort { lhs, rhs in
            if lhs.isDir != rhs.isDir { return lhs.isDir }
            return lhs.name.localizedCaseInsensitiveCompare(rhs.name) == .orderedAscending
        }
        sendJsonResponse(conn, value: MediaListDTO(rootId: rootId, path: relPath, items: items))
    }

    private func handleMediaStream(_ conn: NWConnection, req: HttpRequest, prefs: AppPreferences) {
        let rootId = req.query["rootId"] ?? ""
        let relPath = req.query["path"] ?? ""
        guard let root = prefs.mediaRoots.first(where: { $0.id == rootId }),
              let targetFile = HttpHelpers.resolveSafePath(root: URL(fileURLWithPath: root.path), relativePath: relPath),
              FileManager.default.fileExists(atPath: targetFile.path) else {
            sendSimpleResponse(conn, status: "404 Not Found", contentType: "text/plain", body: Data("File Not Found".utf8))
            return
        }
        serveFile(conn, fileURL: targetFile, req: req)
    }

    private func serveFile(_ conn: NWConnection, fileURL: URL, req: HttpRequest) {
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: fileURL.path),
              let fileSize = (attrs[.size] as? NSNumber)?.int64Value else {
            sendSimpleResponse(conn, status: "404 Not Found", contentType: "text/plain", body: Data("Not Found".utf8))
            return
        }

        let mime = HttpHelpers.mimeType(for: fileURL)
        let isHead = req.method == "HEAD"

        if let rangeHeader = req.headers["range"],
           let byteRange = HttpHelpers.parseByteRange(rangeHeader, fileSize: fileSize) {
            let header =
                "HTTP/1.1 206 Partial Content\r\n" +
                "Content-Type: \(mime)\r\n" +
                "Accept-Ranges: bytes\r\n" +
                "Content-Range: bytes \(byteRange.start)-\(byteRange.end)/\(fileSize)\r\n" +
                "Content-Length: \(byteRange.length)\r\n" +
                "X-Content-Type-Options: nosniff\r\n" +
                "X-Frame-Options: SAMEORIGIN\r\n" +
                "Referrer-Policy: no-referrer\r\n" +
                "Connection: close\r\n\r\n"
            conn.send(content: Data(header.utf8), completion: .contentProcessed { [weak self] err in
                if err != nil || isHead {
                    conn.cancel()
                    return
                }
                self?.streamFileChunks(conn, fileURL: fileURL, offset: byteRange.start, remaining: byteRange.length)
            })
            return
        }

        let header =
            "HTTP/1.1 200 OK\r\n" +
            "Content-Type: \(mime)\r\n" +
            "Accept-Ranges: bytes\r\n" +
            "Content-Length: \(fileSize)\r\n" +
            "Cache-Control: no-cache\r\n" +
            "X-Content-Type-Options: nosniff\r\n" +
            "X-Frame-Options: SAMEORIGIN\r\n" +
            "Referrer-Policy: no-referrer\r\n" +
            "Connection: close\r\n\r\n"
        conn.send(content: Data(header.utf8), completion: .contentProcessed { [weak self] err in
            if err != nil || isHead {
                conn.cancel()
                return
            }
            self?.streamFileChunks(conn, fileURL: fileURL, offset: 0, remaining: fileSize)
        })
    }

    private func streamFileChunks(_ conn: NWConnection, fileURL: URL, offset: Int64, remaining: Int64) {
        guard let handle = try? FileHandle(forReadingFrom: fileURL) else {
            conn.cancel()
            return
        }
        try? handle.seek(toOffset: UInt64(offset))
        sendNextChunk(conn, handle: handle, remaining: remaining)
    }

    private func sendNextChunk(_ conn: NWConnection, handle: FileHandle, remaining: Int64) {
        if remaining <= 0 {
            try? handle.close()
            conn.cancel()
            return
        }
        let chunkSize = Int(min(131_072, remaining))
        let chunk = (try? handle.read(upToCount: chunkSize)) ?? Data()
        if chunk.isEmpty {
            try? handle.close()
            conn.cancel()
            return
        }
        conn.send(content: chunk, completion: .contentProcessed { [weak self] err in
            if err != nil {
                try? handle.close()
                conn.cancel()
                return
            }
            self?.sendNextChunk(conn, handle: handle, remaining: remaining - Int64(chunk.count))
        })
    }

    private func sendJsonResponse<T: Encodable>(_ conn: NWConnection, value: T) {
        let data = (try? JSONEncoder().encode(value)) ?? Data("{}".utf8)
        sendSimpleResponse(conn, status: "200 OK", contentType: "application/json; charset=utf-8", body: data)
    }

    private func sendSimpleResponse(_ conn: NWConnection, status: String, contentType: String, body: Data, extraHeaders: String = "") {
        let header =
            "HTTP/1.1 \(status)\r\n" +
            "Content-Type: \(contentType)\r\n" +
            "Content-Length: \(body.count)\r\n" +
            "Cache-Control: no-store\r\n" +
            "X-Content-Type-Options: nosniff\r\n" +
            "X-Frame-Options: SAMEORIGIN\r\n" +
            "Referrer-Policy: no-referrer\r\n" +
            extraHeaders +
            "Connection: close\r\n\r\n"
        var full = Data(header.utf8)
        full.append(body)
        conn.send(content: full, completion: .contentProcessed { _ in
            conn.cancel()
        })
    }

    private func upgradeToWebSocket(_ conn: NWConnection, clientKey: String) {
        let accept = HttpHelpers.webSocketAcceptKey(for: clientKey)
        let response =
            "HTTP/1.1 101 Switching Protocols\r\n" +
            "Upgrade: websocket\r\n" +
            "Connection: Upgrade\r\n" +
            "Sec-WebSocket-Accept: \(accept)\r\n\r\n"

        let client = WsClient(connection: conn)
        wsClients[client.id] = client
        delegate?.serverDidUpdateClientCount(wsClients.count)

        conn.send(content: Data(response.utf8), completion: .contentProcessed { [weak self] err in
            guard let self, err == nil else {
                self?.removeWsClient(client.id)
                return
            }
            if let info = self.delegate?.serverHostInfo(),
               let infoData = try? JSONEncoder().encode(info),
               let infoObj = try? JSONSerialization.jsonObject(with: infoData) {
                self.sendJson(["type": "status", "info": infoObj], to: client.id)
            }
            self.receiveWsFrames(client)
        })
    }

    private func receiveWsFrames(_ client: WsClient) {
        client.connection.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if error != nil || (isComplete && (data == nil || data!.isEmpty)) {
                self.removeWsClient(client.id)
                return
            }
            if let chunk = data {
                client.buffer.append(chunk)
            }
            while let frame = HttpHelpers.decodeWebSocketFrame(from: client.buffer) {
                client.buffer.removeFirst(frame.consumedBytes)
                switch frame.opcode {
                case 0x1:
                    self.handleWsTextMessage(client, payload: frame.payload)
                case 0x8:
                    self.removeWsClient(client.id)
                    return
                case 0x9:
                    let pong = HttpHelpers.encodeWebSocketFrame(opcode: 0xA, payload: frame.payload)
                    client.connection.send(content: pong, completion: .idempotent)
                default:
                    break
                }
            }
            self.receiveWsFrames(client)
        }
    }

    private func handleWsTextMessage(_ client: WsClient, payload: Data) {
        guard let obj = try? JSONSerialization.jsonObject(with: payload) as? [String: Any],
              let type = obj["type"] as? String else { return }

        switch type {
        case "rtc_join":
            client.wantAudio = (obj["wantAudio"] as? Bool) ?? false
            delegate?.serverDidReceiveClientJoin(clientId: client.id, wantAudio: client.wantAudio)

        case "rtc_audio":
            client.wantAudio = (obj["enabled"] as? Bool) ?? false

        case "rtc_leave":
            client.wantAudio = false
            delegate?.serverDidReceiveClientLeave(clientId: client.id)

        case "rtc_answer":
            let sid = (obj["sessionId"] as? Int) ?? 0
            if let sdpDict = obj["sdp"] as? [String: Any],
               let sdpType = sdpDict["type"] as? String,
               let sdp = sdpDict["sdp"] as? String {
                delegate?.serverDidReceiveRtcAnswer(clientId: client.id, sessionId: sid, sdpType: sdpType, sdp: sdp)
            }

        case "rtc_ice":
            let sid = (obj["sessionId"] as? Int) ?? 0
            if let candDict = obj["candidate"] as? [String: Any],
               let cand = candDict["candidate"] as? String {
                let mid = candDict["sdpMid"] as? String
                let idx = Int32((candDict["sdpMLineIndex"] as? Int) ?? 0)
                delegate?.serverDidReceiveRtcIce(clientId: client.id, sessionId: sid, candidate: cand, sdpMid: mid, sdpMLineIndex: idx)
            }

        case "control":
            if let ctrlObj = obj["payload"],
               let ctrlData = try? JSONSerialization.data(withJSONObject: ctrlObj),
               let parsed = try? JSONDecoder().decode(ControlPayload.self, from: ctrlData) {
                delegate?.serverDidReceiveControl(clientId: client.id, payload: parsed)
            }

        default:
            break
        }
    }

    private func removeWsClient(_ id: UUID) {
        if let client = wsClients.removeValue(forKey: id) {
            client.connection.cancel()
            delegate?.serverDidReceiveClientLeave(clientId: id)
            delegate?.serverDidUpdateClientCount(wsClients.count)
        }
    }
}
