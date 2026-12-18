import XCTest
@testable import CarCastCore

final class CarCastCoreTests: XCTestCase {
    func testParseByteRange() {
        let r1 = HttpHelpers.parseByteRange("bytes=0-1023", fileSize: 10000)
        XCTAssertEqual(r1, ByteRange(start: 0, end: 1023))
        XCTAssertEqual(r1?.length, 1024)

        let r2 = HttpHelpers.parseByteRange("bytes=500-", fileSize: 1000)
        XCTAssertEqual(r2, ByteRange(start: 500, end: 999))

        let r3 = HttpHelpers.parseByteRange("bytes=-200", fileSize: 1000)
        XCTAssertEqual(r3, ByteRange(start: 800, end: 999))

        let invalid = HttpHelpers.parseByteRange("bytes=1500-2000", fileSize: 1000)
        XCTAssertNil(invalid)
    }

    func testResolveSafePathBlocksDirectoryTraversal() {
        let root = URL(fileURLWithPath: "/tmp/carcast-safe-root")
        XCTAssertNotNil(HttpHelpers.resolveSafePath(root: root, relativePath: "index.html"))
        XCTAssertNotNil(HttpHelpers.resolveSafePath(root: root, relativePath: "sub/movie.mp4"))
        XCTAssertNil(HttpHelpers.resolveSafePath(root: root, relativePath: "../../etc/passwd"))
        XCTAssertNil(HttpHelpers.resolveSafePath(root: root, relativePath: "sub/../../../etc/passwd"))
    }

    func testWebSocketAcceptKeyAndFrameRoundTrip() {
        let accept = HttpHelpers.webSocketAcceptKey(for: "dGhlIHNhbXBsZSBub25jZQ==")
        XCTAssertEqual(accept, "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=")

        let payload = Data("{\"type\":\"rtc_join\"}".utf8)
        let encoded = HttpHelpers.encodeWebSocketFrame(opcode: 0x1, payload: payload)
        let decoded = HttpHelpers.decodeWebSocketFrame(from: encoded)
        XCTAssertNotNil(decoded)
        XCTAssertEqual(decoded?.opcode, 0x1)
        XCTAssertEqual(decoded?.payload, payload)
        XCTAssertEqual(decoded?.consumedBytes, encoded.count)
    }

    func testPatchMdnsCandidate() {
        let raw = "candidate:1 1 udp 2122260223 1234abcd-ef56.local 54321 typ host"
        let patched = NetworkUtils.patchMdnsCandidate(raw, lanIP: "10.119.57.159")
        XCTAssertEqual(patched, "candidate:1 1 udp 2122260223 10.119.57.159 54321 typ host")

        let normal = "candidate:1 1 udp 2122260223 10.119.57.159 54321 typ host"
        XCTAssertNil(NetworkUtils.patchMdnsCandidate(normal, lanIP: "10.119.57.159"))
    }

    func testOptimizeVideoSdpPrefersH264BaselineAndBitrate() {
        let sample = [
            "v=0",
            "m=video 9 UDP/TLS/RTP/SAVPF 96 97 100 101 102 103",
            "c=IN IP4 0.0.0.0",
            "a=rtpmap:96 VP8/90000",
            "a=rtpmap:97 rtx/90000",
            "a=fmtp:97 apt=96",
            "a=rtpmap:100 H264/90000",
            "a=fmtp:100 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=640c1f",
            "a=rtpmap:101 rtx/90000",
            "a=fmtp:101 apt=100",
            "a=rtpmap:102 H264/90000",
            "a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f",
            "a=rtpmap:103 rtx/90000",
            "a=fmtp:103 apt=102"
        ].joined(separator: "\r\n")

        let out = NetworkUtils.optimizeVideoSdp(sample, minBitrateKbps: 2500, startBitrateKbps: 6000, maxBitrateKbps: 12000)
        let lines = out.components(separatedBy: "\r\n")
        XCTAssertEqual(lines[1], "m=video 9 UDP/TLS/RTP/SAVPF 102 103 100 101 96 97")
        XCTAssertEqual(lines[3], "b=AS:12000")
        XCTAssertTrue(lines.contains("a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f;x-google-min-bitrate=2500;x-google-start-bitrate=6000;x-google-max-bitrate=12000"))
    }

    func testConfigStoreRoundTrip() {
        let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("carcast-test-\(UUID().uuidString).json")
        defer { try? FileManager.default.removeItem(at: tmp) }

        let store = ConfigStore(storageURL: tmp)
        var prefs = store.load()
        prefs.port = 9001
        prefs.portalConfig.portalMode = "custom_site"
        store.save(prefs)

        let reloaded = ConfigStore(storageURL: tmp).load()
        XCTAssertEqual(reloaded.port, 9001)
        XCTAssertEqual(reloaded.portalConfig.portalMode, "custom_site")
    }

    func testLocalHttpServerServesApiInfoAndRange206() async throws {
        let tmpDir = FileManager.default.temporaryDirectory.appendingPathComponent("carcast-srv-\(UUID().uuidString)")
        let mediaDir = tmpDir.appendingPathComponent("media")
        try FileManager.default.createDirectory(at: mediaDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tmpDir) }

        let sampleData = Data((0..<4096).map { UInt8($0 % 251) })
        try sampleData.write(to: mediaDir.appendingPathComponent("clip.mp4"))
        try Data("<html>ok</html>".utf8).write(to: tmpDir.appendingPathComponent("index.html"))

        let store = ConfigStore(storageURL: tmpDir.appendingPathComponent("prefs.json"))
        var prefs = store.load()
        prefs.mediaRoots = [MediaRootConfig(id: "m1", name: "Test", path: mediaDir.path)]
        store.save(prefs)

        let server = LocalHttpWsServer(configStore: store, webRootURL: tmpDir)
        let testPort: UInt16 = 18889
        try server.start(port: testPort)
        defer { server.stop() }
        try await Task.sleep(nanoseconds: 250_000_000)

        let (infoData, infoResp) = try await URLSession.shared.data(from: URL(string: "http://127.0.0.1:\(testPort)/api/info")!)
        XCTAssertEqual((infoResp as? HTTPURLResponse)?.statusCode, 200)
        let info = try JSONDecoder().decode(HostInfo.self, from: infoData)
        XCTAssertEqual(info.platform, "macos")

        var rangeReq = URLRequest(url: URL(string: "http://127.0.0.1:\(testPort)/api/media/stream?rootId=m1&path=clip.mp4")!)
        rangeReq.setValue("bytes=100-199", forHTTPHeaderField: "Range")
        let (chunk, rangeResp) = try await URLSession.shared.data(for: rangeReq)
        let httpResp = rangeResp as? HTTPURLResponse
        XCTAssertEqual(httpResp?.statusCode, 206)
        XCTAssertEqual(httpResp?.value(forHTTPHeaderField: "X-Content-Type-Options"), "nosniff")
        XCTAssertEqual(chunk.count, 100)
        XCTAssertEqual(chunk, sampleData[100..<200])
    }

    func testSecurityGuardAndPinProtectedServer() async throws {
        var now: TimeInterval = 1000
        let guardObj = SecurityGuard(maxFailures: 5, lockDurationSec: 30, nowProvider: { now })
        XCTAssertEqual(guardObj.verifyPin(clientKey: "10.0.0.2", providedPin: "000000", expectedPin: "654321"), .denied(remainingAttempts: 4))
        for _ in 0..<3 {
            _ = guardObj.verifyPin(clientKey: "10.0.0.2", providedPin: "111111", expectedPin: "654321")
        }
        XCTAssertEqual(guardObj.verifyPin(clientKey: "10.0.0.2", providedPin: "222222", expectedPin: "654321"), .locked(retryAfterSeconds: 30))
        now += 31
        XCTAssertEqual(guardObj.verifyPin(clientKey: "10.0.0.2", providedPin: "654321", expectedPin: "654321"), .allowed)

        XCTAssertTrue(SecurityGuard.isOriginAllowed(originHeader: "http://10.0.0.1:8889", hostHeader: "10.0.0.1:8889"))
        XCTAssertFalse(SecurityGuard.isOriginAllowed(originHeader: "https://attacker.invalid", hostHeader: "10.0.0.1:8889"))

        // 集成测试：开启安全码后无 PIN 返回 401，携带正确 PIN 返回 200
        let tmpDir = FileManager.default.temporaryDirectory.appendingPathComponent("carcast-sec-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: tmpDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tmpDir) }
        try Data("<html>ok</html>".utf8).write(to: tmpDir.appendingPathComponent("index.html"))

        let store = ConfigStore(storageURL: tmpDir.appendingPathComponent("prefs.json"))
        var prefs = store.load()
        prefs.pinEnabled = true
        prefs.accessPin = "246810"
        store.save(prefs)

        let server = LocalHttpWsServer(configStore: store, webRootURL: tmpDir)
        let testPort: UInt16 = 18890
        try server.start(port: testPort)
        defer { server.stop() }
        try await Task.sleep(nanoseconds: 250_000_000)

        let (_, unauthResp) = try await URLSession.shared.data(from: URL(string: "http://127.0.0.1:\(testPort)/api/info")!)
        XCTAssertEqual((unauthResp as? HTTPURLResponse)?.statusCode, 401)

        var authedReq = URLRequest(url: URL(string: "http://127.0.0.1:\(testPort)/api/info")!)
        authedReq.setValue("246810", forHTTPHeaderField: "X-CarCast-Pin")
        let (_, authedResp) = try await URLSession.shared.data(for: authedReq)
        XCTAssertEqual((authedResp as? HTTPURLResponse)?.statusCode, 200)
    }
}
