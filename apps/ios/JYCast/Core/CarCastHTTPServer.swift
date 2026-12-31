import Foundation
import Network
import UIKit

/// Pure-Swift Network.framework HTTP/1.1 + HTTP 206 Byte-Range + RFC 6455 WebSocket LAN server.
/// Implements 100% protocol parity with JY Cast Android (CarCastServerService.kt) for car-web.
public final class CarCastHTTPServer: @unchecked Sendable {
    private final class WsPeer: @unchecked Sendable {
        let id: String
        let conn: NWConnection
        var wantAudio: Bool = false
        var wantVideo: Bool = false
        var needsInit: Bool = true
        var buffer = Data()

        init(id: String, conn: NWConnection) {
            self.id = id
            self.conn = conn
        }
    }

    private let queue = DispatchQueue(label: "com.carcast.ios.http", qos: .userInitiated)
    private let configStore: ConfigStore
    private let securityGuard = SecurityGuard()
    private let nowPlayingBridge = NowPlayingBridge()
    private let telemetryBridge = TelemetrySensorBridge()
    private let ingest = LocalIngestReceiver()
    private let keepAlive = BackgroundKeepAlive()

    private let jsonEncoder: JSONEncoder = {
        let e = JSONEncoder()
        return e
    }()
    private let jsonDecoder = JSONDecoder()

    private var listener: NWListener?
    private var pathMonitor: NWPathMonitor?
    private var pendingNetworkRefresh: DispatchWorkItem?
    private var pendingListenerRecovery: DispatchWorkItem?
    private var foregroundObserver: NSObjectProtocol?
    private var desiredRunning = false
    private var wsPeers: [String: WsPeer] = [:]
    private var cachedFmp4Init: Data?
    private var latestCompatJpeg: Data?
    private var compatAudioQueue: [Data] = []
    private var activeCasting: Bool = false
    private var preferredAudioRoute: String = "phone"

    public var onStateChanged: ((_ running: Bool, _ casting: Bool, _ clients: Int, _ lastError: String?) -> Void)?
    public var onPrefsChangedFromWeb: ((AppPreferences) -> Void)?
    public var onNetworkChanged: ((NetworkSnapshot) -> Void)?
    public var onAudioRouteChanged: ((String) -> Void)?

    public private(set) var isRunning = false

    public init(configStore: ConfigStore) {
        self.configStore = configStore
        let initPrefs = configStore.load()
        self.preferredAudioRoute = initPrefs.castAudioRoute == "car" ? "car" : "phone"
        setupIngestCallbacks()
        startNetworkMonitor()
        registerLifecycleObserver()
    }

    deinit {
        if let obs = foregroundObserver {
            NotificationCenter.default.removeObserver(obs)
        }
        pendingListenerRecovery?.cancel()
        pendingNetworkRefresh?.cancel()
        pathMonitor?.cancel()
    }

    private func registerLifecycleObserver() {
        foregroundObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.recoverIfNeeded()
        }
    }

    public func recoverIfNeeded() {
        queue.async {
            guard self.desiredRunning else { return }
            let prefs = self.configStore.load()
            if prefs.keepBackgroundAlive {
                self.keepAlive.ensureRunningIfEnabled()
            }
            if !self.isRunning {
                self.startListenerUnlocked()
            }
        }
    }

    private func startNetworkMonitor() {
        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { [weak self] _ in
            guard let self else { return }
            self.pendingNetworkRefresh?.cancel()
            let item = DispatchWorkItem { [weak self] in
                guard let self else { return }
                let prefs = self.configStore.load()
                let snap = NetworkUtils.networkSnapshot(port: prefs.port)
                if self.isRunning {
                    if prefs.keepBackgroundAlive {
                        self.keepAlive.ensureRunningIfEnabled()
                    }
                    self.broadcastStatusUnlocked()
                } else if self.desiredRunning {
                    self.scheduleListenerRecoveryUnlocked()
                }
                DispatchQueue.main.async { [weak self] in
                    self?.onNetworkChanged?(snap)
                }
            }
            self.pendingNetworkRefresh = item
            self.queue.asyncAfter(deadline: .now() + 0.5, execute: item)
        }
        monitor.start(queue: queue)
        self.pathMonitor = monitor
    }

    private func setupIngestCallbacks() {
        ingest.onBroadcastStateChanged = { [weak self] broadcasting in
            guard let self else { return }
            self.queue.async {
                self.activeCasting = broadcasting
                if !broadcasting {
                    self.cachedFmp4Init = nil
                    self.latestCompatJpeg = nil
                    self.compatAudioQueue.removeAll()
                }
                self.broadcastStatusUnlocked()
                self.notifyStateUnlocked(error: nil)
            }
        }

        ingest.onPacket = { [weak self] type, payload in
            guard let self else { return }
            self.queue.async {
                switch type {
                case .fmp4Init:
                    self.cachedFmp4Init = payload
                    let framed = Self.wrapJYF4(flags: 0x01, payload: payload)
                    let wsData = WebSocketFramer.encodeBinary(framed)
                    for peer in self.wsPeers.values where peer.wantVideo {
                        peer.needsInit = false
                        peer.conn.send(content: wsData, completion: .idempotent)
                    }
                case .fmp4Keyframe, .fmp4Delta:
                    let flags: UInt8 = (type == .fmp4Keyframe) ? 0x02 : 0x00
                    let framed = Self.wrapJYF4(flags: flags, payload: payload)
                    let wsData = WebSocketFramer.encodeBinary(framed)
                    for peer in self.wsPeers.values where peer.wantVideo {
                        if peer.needsInit, let initSeg = self.cachedFmp4Init {
                            let initWs = WebSocketFramer.encodeBinary(Self.wrapJYF4(flags: 0x01, payload: initSeg))
                            peer.conn.send(content: initWs, completion: .idempotent)
                            peer.needsInit = false
                        }
                        peer.conn.send(content: wsData, completion: .idempotent)
                    }
                case .pcmAudio:
                    if self.compatAudioQueue.count >= 16 { self.compatAudioQueue.removeFirst() }
                    self.compatAudioQueue.append(payload)
                    let wsData = WebSocketFramer.encodeBinary(payload)
                    for peer in self.wsPeers.values where peer.wantAudio {
                        peer.conn.send(content: wsData, completion: .idempotent)
                    }
                case .compatJpeg:
                    self.latestCompatJpeg = payload
                }
            }
        }
    }

    private static func wrapJYF4(flags: UInt8, payload: Data) -> Data {
        var out = Data(capacity: 5 + payload.count)
        out.append(contentsOf: [0x4A, 0x59, 0x46, 0x34, flags]) // "JYF4" + flags
        out.append(payload)
        return out
    }

    public func start() {
        queue.async {
            self.desiredRunning = true
            self.pendingListenerRecovery?.cancel()
            self.pendingListenerRecovery = nil
            if self.isRunning { return }
            self.startListenerUnlocked()
        }
    }

    private func startListenerUnlocked() {
        if self.isRunning { return }
        self.listener?.cancel()
        self.listener = nil
        let prefs = self.configStore.load()
        let portVal = UInt16(clamping: prefs.port)
        guard let nwPort = NWEndpoint.Port(rawValue: portVal) else {
            self.notifyStateUnlocked(error: "无效端口号：\(prefs.port)")
            return
        }

        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        do {
            let nwListener = try NWListener(using: params, on: nwPort)
            // 官方 Bonjour 服务广播（无需受限 multicast entitlement，个人免费证书/侧载可用）
            nwListener.service = NWListener.Service(name: "JYCast", type: "_http._tcp")
            nwListener.stateUpdateHandler = { [weak self] st in
                guard let self else { return }
                switch st {
                case .ready:
                    self.isRunning = true
                    self.pendingListenerRecovery?.cancel()
                    self.pendingListenerRecovery = nil
                    self.ingest.start()
                    if prefs.keepBackgroundAlive { self.keepAlive.setEnabled(true) }
                    self.notifyStateUnlocked(error: nil)
                case .failed(let err):
                    self.isRunning = false
                    if self.desiredRunning {
                        self.scheduleListenerRecoveryUnlocked()
                    } else {
                        self.notifyStateUnlocked(error: "服务启动失败：\(err.localizedDescription)")
                    }
                case .cancelled:
                    self.isRunning = false
                    self.notifyStateUnlocked(error: nil)
                default:
                    break
                }
            }
            nwListener.newConnectionHandler = { [weak self] conn in
                self?.handleNewTCPConnection(conn)
            }
            self.listener = nwListener
            nwListener.start(queue: self.queue)
        } catch {
            self.notifyStateUnlocked(error: "无法监听端口 \(portVal)：\(error.localizedDescription)")
            if self.desiredRunning {
                self.scheduleListenerRecoveryUnlocked()
            }
        }
    }

    private func scheduleListenerRecoveryUnlocked() {
        guard self.desiredRunning, self.pendingListenerRecovery == nil else { return }
        let work = DispatchWorkItem { [weak self] in
            guard let self else { return }
            self.pendingListenerRecovery = nil
            if self.desiredRunning && !self.isRunning {
                self.startListenerUnlocked()
            }
        }
        self.pendingListenerRecovery = work
        self.queue.asyncAfter(deadline: .now() + 1.0, execute: work)
    }

    public func stop() {
        queue.async {
            self.desiredRunning = false
            self.pendingListenerRecovery?.cancel()
            self.pendingListenerRecovery = nil
            self.ingest.stop()
            self.telemetryBridge.stop()
            self.keepAlive.setEnabled(false)
            self.listener?.cancel()
            self.listener = nil
            for peer in self.wsPeers.values {
                peer.conn.cancel()
            }
            self.wsPeers.removeAll()
            self.isRunning = false
            self.activeCasting = false
            self.notifyStateUnlocked(error: nil)
        }
    }

    public func setBackgroundKeepAlive(_ enabled: Bool) {
        queue.async {
            if self.isRunning {
                self.keepAlive.setEnabled(enabled)
            }
        }
    }

    public func setAudioRoute(_ route: String) {
        let normalized = route == "car" ? "car" : "phone"
        queue.async {
            self.applyAudioRouteUnlocked(normalized, persist: true, notifyHost: false)
        }
    }

    private func applyAudioRouteUnlocked(_ route: String, persist: Bool, notifyHost: Bool) {
        let normalized = route == "car" ? "car" : "phone"
        self.preferredAudioRoute = normalized
        let wantCar = (normalized == "car")
        for peer in self.wsPeers.values {
            peer.wantAudio = wantCar
        }
        if persist {
            var prefs = self.configStore.load()
            prefs.castAudioRoute = normalized
            prefs.audioEnabled = wantCar
            self.configStore.save(prefs)
            if notifyHost {
                DispatchQueue.main.async { [weak self] in
                    self?.onPrefsChangedFromWeb?(prefs)
                    self?.onAudioRouteChanged?(normalized)
                }
            }
        } else if notifyHost {
            DispatchQueue.main.async { [weak self] in
                self?.onAudioRouteChanged?(normalized)
            }
        }
        let capturing = wantCar && self.activeCasting
        let audioStateMsg = #"{"type":"audio_state","route":"\#(normalized)","capturing":\#(capturing ? "true" : "false")}"#
        self.broadcastWsTextUnlocked(audioStateMsg)
        self.broadcastStatusUnlocked()
    }

    public func broadcastConfigReload() {
        queue.async {
            self.broadcastConfigUnlocked()
            self.broadcastStatusUnlocked()
        }
    }

    public func sendPhotoFrameCommand(_ action: String) {
        guard ["enter", "exit", "next", "prev"].contains(action) else { return }
        queue.async {
            let msg = #"{"type":"photo_frame_cmd","action":"\#(action)"}"#
            self.broadcastWsTextUnlocked(msg)
        }
    }

    private func notifyStateUnlocked(error: String?) {
        let running = self.isRunning
        let casting = self.activeCasting
        let clients = self.wsPeers.count
        DispatchQueue.main.async { [weak self] in
            self?.onStateChanged?(running, casting, clients, error)
        }
    }

    // MARK: - HTTP Connection Lifecycle

    private func handleNewTCPConnection(_ conn: NWConnection) {
        conn.start(queue: queue)
        receiveHTTPRequest(on: conn, accumulated: Data())
    }

    private func receiveHTTPRequest(on conn: NWConnection, accumulated: Data) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 65_536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if error != nil || (isComplete && (data == nil || data!.isEmpty)) {
                conn.cancel()
                return
            }
            var buf = accumulated
            if let data { buf.append(data) }

            let separator = Data("\r\n\r\n".utf8)
            guard let headerEndRange = buf.range(of: separator) else {
                if buf.count > 65_536 {
                    conn.cancel()
                } else {
                    self.receiveHTTPRequest(on: conn, accumulated: buf)
                }
                return
            }

            let headerData = buf.subdata(in: buf.startIndex..<headerEndRange.lowerBound)
            guard let headerStr = String(data: headerData, encoding: .utf8) else {
                conn.cancel()
                return
            }
            let lines = headerStr.components(separatedBy: "\r\n")
            guard let reqLine = lines.first else {
                conn.cancel()
                return
            }
            let parts = reqLine.split(separator: " ", maxSplits: 2)
            guard parts.count >= 2 else {
                conn.cancel()
                return
            }
            let method = String(parts[0]).uppercased()
            let rawTarget = String(parts[1])

            var headers: [String: String] = [:]
            for line in lines.dropFirst() {
                if let colon = line.firstIndex(of: ":") {
                    let k = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                    let v = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                    headers[k] = v
                }
            }

            let contentLength = Int(headers["content-length"] ?? "0") ?? 0
            let bodyStart = headerEndRange.upperBound
            let bodyReceived = buf.count - bodyStart
            if contentLength > 0 && bodyReceived < contentLength && contentLength <= 10 * 1024 * 1024 {
                self.receiveHTTPRequest(on: conn, accumulated: buf)
                return
            }

            let body = contentLength > 0
                ? buf.subdata(in: bodyStart..<min(buf.count, bodyStart + contentLength))
                : Data()

            if headers["upgrade"]?.lowercased() == "websocket" {
                self.upgradeToWebSocket(conn: conn, rawTarget: rawTarget, headers: headers)
            } else {
                self.routeHTTP(conn: conn, method: method, rawTarget: rawTarget, headers: headers, body: body)
            }
        }
    }

    // MARK: - Auth Helpers

    private func remoteIP(of conn: NWConnection) -> String {
        if case let .hostPort(host, _) = conn.endpoint {
            return "\(host)"
        }
        return "unknown"
    }

    private func extractPin(rawTarget: String, headers: [String: String]) -> String? {
        if let h = headers["x-carcast-pin"], !h.isEmpty { return h }
        if let comps = URLComponents(string: "http://localhost\(rawTarget)"),
           let q = comps.queryItems?.first(where: { $0.name == "pin" })?.value, !q.isEmpty {
            return q
        }
        if let cookie = headers["cookie"] {
            for part in cookie.split(separator: ";") {
                let kv = part.trimmingCharacters(in: .whitespaces)
                if kv.hasPrefix("carcast_pin=") {
                    return String(kv.dropFirst("carcast_pin=".count))
                }
            }
        }
        return nil
    }

    private func isAuthorized(rawTarget: String, headers: [String: String]) -> Bool {
        let prefs = configStore.load()
        if !prefs.pinEnabled { return true }
        let provided = extractPin(rawTarget: rawTarget, headers: headers) ?? ""
        return SecurityGuard.constantTimeEquals(provided, prefs.accessPin)
    }

    // MARK: - WebSocket Upgrade & Loop

    private func upgradeToWebSocket(conn: NWConnection, rawTarget: String, headers: [String: String]) {
        guard isAuthorized(rawTarget: rawTarget, headers: headers),
              let clientKey = headers["sec-websocket-key"] else {
            sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"error":"PIN required"}"#)
            return
        }

        let accept = SecurityGuard.webSocketAcceptKey(for: clientKey)
        let handshake = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: \(accept)\r\n\r\n"
        let peerId = UUID().uuidString
        let peer = WsPeer(id: peerId, conn: conn)
        wsPeers[peerId] = peer

        conn.send(content: Data(handshake.utf8), completion: .contentProcessed { [weak self] err in
            guard let self else { return }
            if err != nil {
                self.removeWsPeer(id: peerId)
                return
            }
            self.notifyStateUnlocked(error: nil)
            if let statusStr = self.buildStatusMessageJSON() {
                conn.send(content: WebSocketFramer.encodeText(statusStr), completion: .idempotent)
            }
            self.readWebSocketLoop(peer: peer)
        })
    }

    private func readWebSocketLoop(peer: WsPeer) {
        peer.conn.receive(minimumIncompleteLength: 1, maximumLength: 65_536) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if let data, !data.isEmpty {
                peer.buffer.append(data)
                let frames = WebSocketFramer.decodeFrames(from: &peer.buffer)
                for frame in frames {
                    self.handleWsFrame(peer: peer, frame: frame)
                }
            }
            if isComplete || error != nil {
                self.removeWsPeer(id: peer.id)
                return
            }
            self.readWebSocketLoop(peer: peer)
        }
    }

    private func handleWsFrame(peer: WsPeer, frame: WebSocketFrame) {
        switch frame.opcode {
        case .ping:
            peer.conn.send(content: WebSocketFramer.encode(opcode: .pong, payload: frame.payload), completion: .idempotent)
        case .close:
            removeWsPeer(id: peer.id)
        case .text:
            guard let obj = (try? JSONSerialization.jsonObject(with: frame.payload)) as? [String: Any],
                  let type = obj["type"] as? String else { return }
            switch type {
            case "ping":
                let ts = obj["ts"] as? Int64 ?? Int64(Date().timeIntervalSince1970 * 1000)
                peer.conn.send(content: WebSocketFramer.encodeText(#"{"type":"pong","ts":\#(ts)}"#), completion: .idempotent)
            case "rtc_join":
                peer.wantVideo = true
                if let want = obj["wantAudio"] as? Bool {
                    peer.wantAudio = want
                } else {
                    peer.wantAudio = (preferredAudioRoute == "car")
                }
                peer.needsInit = true
                let initNotice = #"{"type":"fmp4_init","codec":"video/mp4; codecs=\"avc1.640028\""}"#
                peer.conn.send(content: WebSocketFramer.encodeText(initNotice), completion: .idempotent)
                if let initSeg = cachedFmp4Init {
                    peer.conn.send(content: WebSocketFramer.encodeBinary(Self.wrapJYF4(flags: 0x01, payload: initSeg)), completion: .idempotent)
                    peer.needsInit = false
                }
            case "rtc_leave":
                peer.wantVideo = false
                // 保持全局音频桥接：仅当处于 phone 路由时关闭音频推送
                peer.wantAudio = (preferredAudioRoute == "car")
            case "rtc_audio":
                let enabled = (obj["enabled"] as? Bool) ?? false
                applyAudioRouteUnlocked(enabled ? "car" : "phone", persist: true, notifyHost: true)
            case "audio_route":
                let route = (obj["route"] as? String) ?? (((obj["enabled"] as? Bool) ?? false) ? "car" : "phone")
                applyAudioRouteUnlocked(route, persist: true, notifyHost: true)
            case "viewport":
                break
            case "control":
                if let payload = obj["payload"] as? [String: Any],
                   let t = payload["t"] as? String, t == "key",
                   let code = payload["code"] as? String {
                    _ = nowPlayingBridge.handleMediaControl(code: code)
                }
            default:
                break
            }
        default:
            break
        }
    }

    private func removeWsPeer(id: String) {
        if let peer = wsPeers.removeValue(forKey: id) {
            peer.conn.cancel()
            notifyStateUnlocked(error: nil)
        }
    }

    private func broadcastWsTextUnlocked(_ text: String) {
        let frame = WebSocketFramer.encodeText(text)
        for peer in wsPeers.values {
            peer.conn.send(content: frame, completion: .idempotent)
        }
    }

    private func buildHostInfo() -> HostInfo {
        let prefs = configStore.load()
        let album = configStore.existingWallpaperAlbum(from: prefs)
        let snap = NetworkUtils.networkSnapshot(port: prefs.port)
        let route = preferredAudioRoute == "car" ? "car" : "phone"
        return HostInfo(
            platform: "ios",
            deviceName: UIDevice.current.name,
            version: AppMeta.versionName,
            port: prefs.port,
            ips: snap.ips,
            fixedUrl: snap.fixedURL,
            mdnsHost: snap.bonjourHost,
            hotspotActive: snap.hotspotActive,
            casting: activeCasting,
            videoMode: "ws_fmp4",
            audioEnabled: (route == "car") && activeCasting,
            audioRoute: route,
            audioMode: "ws_pcm",
            controlEnabled: false,
            sourceName: activeCasting ? "iPhone 屏幕镜像" : "iPhone",
            customSiteConfigured: prefs.customSiteConfigured,
            wallpaperConfigured: !album.isEmpty,
            wallpaperCount: album.count,
            interactiveHtmlConfigured: prefs.interactiveHtmlConfigured && FileManager.default.fileExists(atPath: configStore.interactiveWallpaperDir.appendingPathComponent("index.html").path),
            interactiveHtmlName: prefs.interactiveHtmlName,
            interactiveHtmlVersion: prefs.interactiveHtmlVersion,
            customCarModelConfigured: prefs.customCarModelConfigured && FileManager.default.fileExists(atPath: configStore.customCarModelURL.path),
            customCarModelName: prefs.customCarModelName,
            customCarModelVersion: prefs.customCarModelVersion,
            connectedClients: wsPeers.count,
            pinRequired: prefs.pinEnabled,
            appsAvailable: false,
            advancedEnabled: false,
            shizukuReady: false
        )
    }

    private func buildStatusMessageJSON() -> String? {
        guard let infoData = try? jsonEncoder.encode(buildHostInfo()),
              let infoStr = String(data: infoData, encoding: .utf8) else { return nil }
        return #"{"type":"status","info":\#(infoStr)}"#
    }

    private func broadcastStatusUnlocked() {
        if let msg = buildStatusMessageJSON() {
            broadcastWsTextUnlocked(msg)
        }
    }

    private func broadcastConfigUnlocked() {
        let prefs = configStore.load()
        let album = configStore.existingWallpaperAlbum(from: prefs)
        guard let cfgData = try? jsonEncoder.encode(prefs.portalConfig),
              let cfgStr = String(data: cfgData, encoding: .utf8),
              let albumData = try? jsonEncoder.encode(album),
              let albumStr = String(data: albumData, encoding: .utf8) else { return }
        let msg = #"{"type":"config_updated","config":\#(cfgStr),"album":\#(albumStr)}"#
        broadcastWsTextUnlocked(msg)
    }

    // MARK: - HTTP Router

    private func routeHTTP(conn: NWConnection, method: String, rawTarget: String, headers: [String: String], body: Data) {
        let comps = URLComponents(string: "http://localhost\(rawTarget)")
        let path = comps?.path ?? "/"
        let query = Dictionary(uniqueKeysWithValues: (comps?.queryItems ?? []).map { ($0.name, $0.value ?? "") })

        // Public Auth Endpoints
        if method == "GET" && path == "/api/auth/status" {
            let prefs = configStore.load()
            let ip = remoteIP(of: conn)
            let authed = isAuthorized(rawTarget: rawTarget, headers: headers)
            let locked = securityGuard.lockRemainingSeconds(for: ip)
            let json = #"{"pinRequired":\#(prefs.pinEnabled),"authenticated":\#(authed),"lockedSeconds":\#(locked),"version":"\#(AppMeta.versionName)","platform":"ios"}"#
            sendJSON(conn: conn, status: "200 OK", json: json)
            return
        }

        if method == "POST" && path == "/api/auth/verify" {
            let prefs = configStore.load()
            if !prefs.pinEnabled {
                sendJSON(conn: conn, status: "200 OK", json: #"{"ok":true}"#)
                return
            }
            let ip = remoteIP(of: conn)
            let bodyPin = ((try? JSONSerialization.jsonObject(with: body)) as? [String: Any])?["pin"] as? String
            let provided = bodyPin ?? extractPin(rawTarget: rawTarget, headers: headers)
            switch securityGuard.verifyPin(ip: ip, provided: provided, expected: prefs.accessPin) {
            case .allowed:
                sendJSON(
                    conn: conn,
                    status: "200 OK",
                    json: #"{"ok":true}"#,
                    extraHeaders: ["Set-Cookie": "carcast_pin=\(prefs.accessPin); Path=/; SameSite=Strict"]
                )
            case .denied(let remaining):
                sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"ok":false,"error":"安全码错误","remainingAttempts":\#(remaining)}"#)
            case .locked(let retry):
                sendJSON(conn: conn, status: "429 Too Many Requests", json: #"{"ok":false,"error":"尝试次数过多，请稍后再试","lockedSeconds":\#(retry)}"#)
            }
            return
        }

        // Protected API Endpoints
        if path.hasPrefix("/api/") {
            guard isAuthorized(rawTarget: rawTarget, headers: headers) else {
                sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"error":"PIN required"}"#)
                return
            }
            handleAPI(conn: conn, method: method, path: path, query: query, headers: headers, body: body)
            return
        }

        // Custom Hosted Static Site
        if path.hasPrefix("/custom/") {
            guard isAuthorized(rawTarget: rawTarget, headers: headers) else {
                sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"error":"PIN required"}"#)
                return
            }
            let rel = String(path.dropFirst("/custom/".count))
            let target = configStore.customSiteDir.appendingPathComponent(rel.isEmpty ? "index.html" : rel).standardizedFileURL
            if target.path.hasPrefix(configStore.customSiteDir.standardizedFileURL.path),
               FileManager.default.fileExists(atPath: target.path) {
                sendFile(conn: conn, fileURL: target, rangeHeader: headers["range"], cacheControl: "no-cache")
            } else {
                sendText(conn: conn, status: "404 Not Found", body: "Not Found")
            }
            return
        }

        // Sandboxed Local Web Plugins (/plugins/<id>/<file>)
        if path.hasPrefix("/plugins/") {
            guard isAuthorized(rawTarget: rawTarget, headers: headers) else {
                sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"error":"PIN required"}"#)
                return
            }
            let rest = String(path.dropFirst("/plugins/".count))
            let comps = rest.split(separator: "/", maxSplits: 1, omittingEmptySubsequences: false)
            let pluginId = comps.first.map(String.init) ?? ""
            let rel = comps.count > 1 ? String(comps[1]) : "index.html"
            if let dir = configStore.pluginDirectory(for: pluginId) {
                let target = dir.appendingPathComponent(rel.isEmpty ? "index.html" : rel).standardizedFileURL
                if target.path.hasPrefix(dir.standardizedFileURL.path),
                   FileManager.default.fileExists(atPath: target.path) {
                    sendFile(conn: conn, fileURL: target, rangeHeader: headers["range"], cacheControl: "no-cache")
                    return
                }
            }
            sendText(conn: conn, status: "404 Not Found", body: "Not Found")
            return
        }

        // Custom Interactive HTML Wallpaper Sandbox
        if path.hasPrefix("/wp-html/") {
            guard isAuthorized(rawTarget: rawTarget, headers: headers) else {
                sendJSON(conn: conn, status: "401 Unauthorized", json: #"{"error":"PIN required"}"#)
                return
            }
            let rel = String(path.dropFirst("/wp-html/".count))
            let target = configStore.interactiveWallpaperDir.appendingPathComponent(rel.isEmpty ? "index.html" : rel).standardizedFileURL
            if target.path.hasPrefix(configStore.interactiveWallpaperDir.standardizedFileURL.path),
               FileManager.default.fileExists(atPath: target.path) {
                sendFile(conn: conn, fileURL: target, rangeHeader: headers["range"], cacheControl: "no-cache")
            } else {
                sendText(conn: conn, status: "404 Not Found", body: "Not Found")
            }
            return
        }

        // Bundled car-web SPA Static Assets
        serveCarWebAsset(conn: conn, path: path, headers: headers)
    }

    private func handleAPI(
        conn: NWConnection,
        method: String,
        path: String,
        query: [String: String],
        headers: [String: String],
        body: Data
    ) {
        if method == "DELETE" && path.hasPrefix("/api/plugins/") {
            let pluginId = String(path.dropFirst("/api/plugins/".count))
            let saved = configStore.uninstallPlugin(pluginId: pluginId)
            broadcastConfigUnlocked()
            DispatchQueue.main.async { [weak self] in self?.onPrefsChangedFromWeb?(saved) }
            sendJSON(conn: conn, status: "200 OK", json: #"{"ok":true}"#)
            return
        }

        switch (method, path) {
        case ("GET", "/api/info"):
            if let data = try? jsonEncoder.encode(buildHostInfo()) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/config"):
            if let data = try? jsonEncoder.encode(configStore.load().portalConfig) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("PUT", "/api/config"):
            guard let updated = try? jsonDecoder.decode(PortalConfig.self, from: body) else {
                sendJSON(conn: conn, status: "400 Bad Request", json: #"{"error":"invalid config"}"#)
                return
            }
            let saved = configStore.updatePortalConfig(updated)
            broadcastConfigUnlocked()
            DispatchQueue.main.async { [weak self] in self?.onPrefsChangedFromWeb?(saved) }
            if let data = try? jsonEncoder.encode(updated) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/car-model.glb"):
            let glbURL = configStore.customCarModelURL
            guard FileManager.default.fileExists(atPath: glbURL.path),
                  let data = try? Data(contentsOf: glbURL) else {
                sendJSON(conn: conn, status: "404 Not Found", json: #"{"error":"car model not configured"}"#)
                return
            }
            sendBytes(
                conn: conn,
                status: "200 OK",
                contentType: "model/gltf-binary",
                data: data,
                extraHeaders: ["Cache-Control": "public, max-age=86400"]
            )
        case ("GET", "/api/wallpapers"):
            let album = configStore.existingWallpaperAlbum()
            if let data = try? jsonEncoder.encode(album) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/wallpaper"):
            let reqId = (query["id"] ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let wantThumb = query["thumb"] == "1"
            let fileURL: URL?
            if wantThumb && !reqId.isEmpty {
                fileURL = configStore.wallpaperThumbFile(for: reqId)
            } else if !reqId.isEmpty {
                fileURL = configStore.wallpaperFile(for: reqId)
            } else {
                fileURL = configStore.resolveActiveWallpaperFile()
            }
            guard let fileURL, FileManager.default.fileExists(atPath: fileURL.path) else {
                sendJSON(conn: conn, status: "404 Not Found", json: #"{"error":"wallpaper not configured"}"#)
                return
            }
            sendFile(conn: conn, fileURL: fileURL, rangeHeader: headers["range"], cacheControl: "public, max-age=86400")
        case ("GET", "/api/telemetry"):
            let snap = telemetryBridge.getSnapshot()
            if let data = try? jsonEncoder.encode(snap) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("POST", "/api/telemetry/calibrate"):
            let obj = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
            let mountMode = obj?["mountMode"] as? String
            let qnh = (obj?["seaLevelPressureHpa"] as? NSNumber)?.floatValue
            let knownAlt = (obj?["knownAltitudeMeters"] as? NSNumber)?.floatValue
            let snap = telemetryBridge.calibrateLevel(mountModeCode: mountMode, seaLevelOverride: qnh, knownAltitude: knownAlt)
            if let data = try? jsonEncoder.encode(snap) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("POST", "/api/telemetry/options"):
            let obj = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
            let resetPeaks = (obj?["resetPeaks"] as? Bool) ?? false
            let snap = resetPeaks ? telemetryBridge.resetPeaks() : telemetryBridge.getSnapshot()
            if let data = try? jsonEncoder.encode(snap) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/plugins"):
            let plugins = configStore.load().portalConfig.widgets.filter { $0.type == "plugin" || $0.type == "link" }
            if let data = try? jsonEncoder.encode(plugins) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("POST", "/api/apps/navigate"):
            let obj = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
            let dest = ((obj?["destination"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            guard !dest.isEmpty else {
                sendJSON(conn: conn, status: "400 Bad Request", json: #"{"ok":false,"error":"请输入目的地"}"#)
                return
            }
            let encoded = dest.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? dest
            let provider = ((obj?["provider"] as? String) ?? "auto").lowercased()
            DispatchQueue.main.async {
                let candidates: [String] = provider == "baidu"
                    ? ["baidumap://map/direction?destination=\(encoded)&mode=driving&src=JYCast",
                       "iosamap://navi?sourceApplication=JYCast&poiname=\(encoded)&dev=0&style=2",
                       "http://maps.apple.com/?daddr=\(encoded)"]
                    : ["iosamap://navi?sourceApplication=JYCast&poiname=\(encoded)&dev=0&style=2",
                       "baidumap://map/direction?destination=\(encoded)&mode=driving&src=JYCast",
                       "http://maps.apple.com/?daddr=\(encoded)"]
                for raw in candidates {
                    if let url = URL(string: raw), UIApplication.shared.canOpenURL(url) {
                        UIApplication.shared.open(url, options: [:], completionHandler: nil)
                        break
                    }
                }
            }
            sendJSON(conn: conn, status: "200 OK", json: #"{"ok":true,"mode":"main_screen","provider":"iOS 导航","casting":\#(activeCasting ? "true" : "false"),"needMirrorStart":\#(!activeCasting ? "true" : "false")}"#)
        case ("GET", "/api/now-playing"):
            let dto = nowPlayingBridge.currentNowPlaying()
            if let data = try? jsonEncoder.encode(dto) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/now-playing/art"):
            if let jpg = nowPlayingBridge.currentArtworkJpeg() {
                sendBytes(conn: conn, status: "200 OK", contentType: "image/jpeg", data: jpg, extraHeaders: ["Cache-Control": "public, max-age=3600"])
            } else {
                sendText(conn: conn, status: "404 Not Found", body: "No Artwork")
            }
        case ("POST", "/api/media-control"):
            let code = (((try? JSONSerialization.jsonObject(with: body)) as? [String: Any])?["code"] as? String) ?? ""
            let ok = nowPlayingBridge.handleMediaControl(code: code)
            sendJSON(conn: conn, status: "200 OK", json: #"{"ok":\#(ok)}"#)
        case ("POST", "/api/cast/release"):
            sendJSON(conn: conn, status: "200 OK", json: #"{"ok":true}"#)
        case ("POST", "/api/audio/route"):
            let obj = (try? JSONSerialization.jsonObject(with: body)) as? [String: Any]
            let rawRoute = (obj?["route"] as? String) ?? (((obj?["enabled"] as? Bool) == true) ? "car" : "phone")
            let nextRoute = rawRoute == "car" ? "car" : "phone"
            applyAudioRouteUnlocked(nextRoute, persist: true, notifyHost: true)
            let cap = (nextRoute == "car") && activeCasting
            sendJSON(conn: conn, status: "200 OK", json: #"{"ok":true,"audioRoute":"\#(nextRoute)","audioEnabled":\#(cap ? "true" : "false")}"#)
        case ("GET", "/api/compat/frame"):
            if let jpg = latestCompatJpeg, activeCasting {
                sendBytes(conn: conn, status: "200 OK", contentType: "image/jpeg", data: jpg, extraHeaders: ["Cache-Control": "no-store"])
            } else {
                sendEmpty(conn: conn, status: "204 No Content")
            }
        case ("GET", "/api/compat/audio"):
            if !compatAudioQueue.isEmpty {
                let pkt = compatAudioQueue.removeFirst()
                sendBytes(conn: conn, status: "200 OK", contentType: "application/octet-stream", data: pkt, extraHeaders: ["Cache-Control": "no-store"])
            } else {
                sendEmpty(conn: conn, status: "204 No Content")
            }
        case ("GET", "/api/media/roots"):
            let roots = configStore.load().mediaRoots.map { MediaRootDTO(id: $0.id, name: $0.name) }
            if let data = try? jsonEncoder.encode(roots) {
                sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
            }
        case ("GET", "/api/media/list"):
            handleMediaList(conn: conn, rootId: query["rootId"] ?? "", relPath: query["path"] ?? "")
        case ("GET", "/api/media/stream"):
            handleMediaStream(conn: conn, rootId: query["rootId"] ?? "", relPath: query["path"] ?? "", rangeHeader: headers["range"])
        default:
            sendJSON(conn: conn, status: "404 Not Found", json: #"{"error":"not found"}"#)
        }
    }

    private func handleMediaList(conn: NWConnection, rootId: String, relPath: String) {
        guard let rootURL = configStore.resolveMediaRootURL(id: rootId) else {
            sendJSON(conn: conn, status: "404 Not Found", json: #"{"error":"root not found"}"#)
            return
        }
        let accessed = rootURL.startAccessingSecurityScopedResource()
        defer { if accessed { rootURL.stopAccessingSecurityScopedResource() } }

        let targetDir = relPath.isEmpty ? rootURL : rootURL.appendingPathComponent(relPath).standardizedFileURL
        guard targetDir.path.hasPrefix(rootURL.standardizedFileURL.path) else {
            sendJSON(conn: conn, status: "403 Forbidden", json: #"{"error":"forbidden"}"#)
            return
        }

        let urls = (try? FileManager.default.contentsOfDirectory(
            at: targetDir,
            includingPropertiesForKeys: [.isDirectoryKey, .fileSizeKey],
            options: [.skipsHiddenFiles]
        )) ?? []

        var items: [MediaItemDTO] = []
        for u in urls {
            let rv = try? u.resourceValues(forKeys: [.isDirectoryKey, .fileSizeKey])
            let isDir = rv?.isDirectory ?? false
            let name = u.lastPathComponent
            let childRel = relPath.isEmpty ? name : "\(relPath)/\(name)"
            if isDir {
                items.append(MediaItemDTO(name: name, path: childRel, isDir: true, size: 0, kind: "dir", mime: nil))
            } else {
                let kind = NetworkUtils.mediaKind(forFileName: name)
                if kind == "video" || kind == "audio" {
                    items.append(MediaItemDTO(
                        name: name,
                        path: childRel,
                        isDir: false,
                        size: Int64(rv?.fileSize ?? 0),
                        kind: kind,
                        mime: NetworkUtils.mimeType(forPath: name)
                    ))
                }
            }
        }
        items.sort { ($0.isDir ? 0 : 1, $0.name.lowercased()) < ($1.isDir ? 0 : 1, $1.name.lowercased()) }
        let dto = MediaListDTO(rootId: rootId, path: relPath, items: items)
        if let data = try? jsonEncoder.encode(dto) {
            sendBytes(conn: conn, status: "200 OK", contentType: "application/json; charset=utf-8", data: data)
        }
    }

    private func handleMediaStream(conn: NWConnection, rootId: String, relPath: String, rangeHeader: String?) {
        guard let rootURL = configStore.resolveMediaRootURL(id: rootId) else {
            sendText(conn: conn, status: "404 Not Found", body: "Not Found")
            return
        }
        let accessed = rootURL.startAccessingSecurityScopedResource()
        let fileURL = rootURL.appendingPathComponent(relPath).standardizedFileURL
        guard fileURL.path.hasPrefix(rootURL.standardizedFileURL.path),
              FileManager.default.fileExists(atPath: fileURL.path) else {
            if accessed { rootURL.stopAccessingSecurityScopedResource() }
            sendText(conn: conn, status: "404 Not Found", body: "Not Found")
            return
        }
        sendFile(conn: conn, fileURL: fileURL, rangeHeader: rangeHeader, cacheControl: "no-store") {
            if accessed { rootURL.stopAccessingSecurityScopedResource() }
        }
    }

    private func serveCarWebAsset(conn: NWConnection, path: String, headers: [String: String]) {
        guard let webRoot = Bundle.main.resourceURL?.appendingPathComponent("car-web", isDirectory: true) else {
            sendText(conn: conn, status: "500 Internal Server Error", body: "Missing car-web bundle")
            return
        }
        let cleanRel: String
        if path == "/" || path == "/portal" || path == "/cast" || path == "/carlink" || path == "/media" {
            cleanRel = "index.html"
        } else if path == "/compat" {
            cleanRel = "compat.html"
        } else {
            cleanRel = String(path.dropFirst())
        }
        var target = webRoot.appendingPathComponent(cleanRel).standardizedFileURL
        if !target.path.hasPrefix(webRoot.standardizedFileURL.path) || !FileManager.default.fileExists(atPath: target.path) {
            target = webRoot.appendingPathComponent("index.html")
        }
        let cache = cleanRel == "index.html" ? "no-cache" : "public, max-age=3600"
        sendFile(conn: conn, fileURL: target, rangeHeader: headers["range"], cacheControl: cache)
    }

    // MARK: - HTTP Response Writers (with RFC 7233 HTTP 206 Byte-Range Streaming)

    private func sendJSON(conn: NWConnection, status: String, json: String, extraHeaders: [String: String] = [:]) {
        sendBytes(conn: conn, status: status, contentType: "application/json; charset=utf-8", data: Data(json.utf8), extraHeaders: extraHeaders)
    }

    private func sendText(conn: NWConnection, status: String, body: String) {
        sendBytes(conn: conn, status: status, contentType: "text/plain; charset=utf-8", data: Data(body.utf8))
    }

    private func sendEmpty(conn: NWConnection, status: String) {
        let resp = "HTTP/1.1 \(status)\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
        conn.send(content: Data(resp.utf8), completion: .contentProcessed { _ in conn.cancel() })
    }

    private func sendBytes(
        conn: NWConnection,
        status: String,
        contentType: String,
        data: Data,
        extraHeaders: [String: String] = [:]
    ) {
        var headerLines = [
            "HTTP/1.1 \(status)",
            "Content-Type: \(contentType)",
            "Content-Length: \(data.count)",
            "X-Content-Type-Options: nosniff",
            "Referrer-Policy: no-referrer",
            "Connection: close"
        ]
        for (k, v) in extraHeaders {
            headerLines.append("\(k): \(v)")
        }
        var packet = Data((headerLines.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        packet.append(data)
        conn.send(content: packet, completion: .contentProcessed { _ in conn.cancel() })
    }

    private func sendFile(
        conn: NWConnection,
        fileURL: URL,
        rangeHeader: String?,
        cacheControl: String,
        onComplete: (() -> Void)? = nil
    ) {
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: fileURL.path),
              let totalSize = attrs[.size] as? Int64,
              let handle = try? FileHandle(forReadingFrom: fileURL) else {
            onComplete?()
            sendText(conn: conn, status: "404 Not Found", body: "File Not Found")
            return
        }

        let mime = NetworkUtils.mimeType(forPath: fileURL.path)
        var start: Int64 = 0
        var end: Int64 = max(0, totalSize - 1)
        var isPartial = false

        if let rangeHeader, rangeHeader.lowercased().hasPrefix("bytes=") {
            let spec = String(rangeHeader.dropFirst(6)).split(separator: ",").first.map(String.init) ?? ""
            let bounds = spec.split(separator: "-", omittingEmptySubsequences: false)
            if bounds.count == 2 {
                if let s = Int64(bounds[0]) {
                    start = min(max(0, s), max(0, totalSize - 1))
                    if let e = Int64(bounds[1]) {
                        end = min(max(start, e), max(0, totalSize - 1))
                    } else {
                        // Cap single range chunk to 4MB for smooth video seeking & low memory
                        end = min(totalSize - 1, start + 4 * 1024 * 1024 - 1)
                    }
                    isPartial = true
                }
            }
        }

        let length = totalSize == 0 ? 0 : (end - start + 1)
        var headerLines = [
            "HTTP/1.1 \(isPartial ? "206 Partial Content" : "200 OK")",
            "Content-Type: \(mime)",
            "Accept-Ranges: bytes",
            "Content-Length: \(length)",
            "Cache-Control: \(cacheControl)",
            "X-Content-Type-Options: nosniff",
            "Connection: close"
        ]
        if isPartial {
            headerLines.append("Content-Range: bytes \(start)-\(end)/\(totalSize)")
        }

        let headerData = Data((headerLines.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        conn.send(content: headerData, completion: .contentProcessed { [weak self] err in
            if err != nil || length == 0 {
                try? handle.close()
                onComplete?()
                conn.cancel()
                return
            }
            try? handle.seek(toOffset: UInt64(start))
            self?.streamFileChunks(conn: conn, handle: handle, remaining: length, onComplete: onComplete)
        })
    }

    private func streamFileChunks(conn: NWConnection, handle: FileHandle, remaining: Int64, onComplete: (() -> Void)?) {
        if remaining <= 0 {
            try? handle.close()
            onComplete?()
            conn.cancel()
            return
        }
        let chunkLen = Int(min(remaining, 131_072))
        let chunk = (try? handle.read(upToCount: chunkLen)) ?? Data()
        if chunk.isEmpty {
            try? handle.close()
            onComplete?()
            conn.cancel()
            return
        }
        conn.send(content: chunk, completion: .contentProcessed { [weak self] err in
            if err != nil {
                try? handle.close()
                onComplete?()
                conn.cancel()
                return
            }
            self?.streamFileChunks(conn: conn, handle: handle, remaining: remaining - Int64(chunk.count), onComplete: onComplete)
        })
    }
}
