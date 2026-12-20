import XCTest
@testable import JYCast

final class JYCastCoreTests: XCTestCase {
    func testSecurityGuardPinLockoutAndWebSocketAccept() {
        let guardObj = SecurityGuard()
        XCTAssertEqual(SecurityGuard.generatePin(digits: 6).count, 6)
        XCTAssertTrue(SecurityGuard.constantTimeEquals("123456", "123456"))
        XCTAssertFalse(SecurityGuard.constantTimeEquals("123456", "123457"))

        // RFC 6455 official test vector
        XCTAssertEqual(
            SecurityGuard.webSocketAcceptKey(for: "dGhlIHNhbXBsZSBub25jZQ=="),
            "s3pPLMBiTxaQ9kYGzzhZRbK+xOo="
        )

        for attempt in 1...4 {
            XCTAssertEqual(
                guardObj.verifyPin(ip: "10.0.0.2", provided: "000000", expected: "654321"),
                .denied(remainingAttempts: 5 - attempt)
            )
        }
        if case .locked(let secs) = guardObj.verifyPin(ip: "10.0.0.2", provided: "000000", expected: "654321") {
            XCTAssertGreaterThan(secs, 0)
        } else {
            XCTFail("Expected lockout after 5 wrong PIN attempts")
        }
        XCTAssertEqual(guardObj.verifyPin(ip: "10.0.0.3", provided: "654321", expected: "654321"), .allowed)
    }

    func testWebSocketFramerRoundtripAndMaskedClientFrame() {
        let textData = WebSocketFramer.encodeText("hello jycast")
        var buf = textData
        let decoded = WebSocketFramer.decodeFrames(from: &buf)
        XCTAssertEqual(decoded.count, 1)
        XCTAssertEqual(decoded.first?.opcode, .text)
        XCTAssertEqual(String(data: decoded[0].payload, encoding: .utf8), "hello jycast")
        XCTAssertTrue(buf.isEmpty)

        // Masked client frame ("Hi")
        let mask: [UInt8] = [0x37, 0xFA, 0x21, 0x3D]
        var maskedFrame = Data([0x81, 0x82])
        maskedFrame.append(contentsOf: mask)
        maskedFrame.append(UInt8(ascii: "H") ^ mask[0])
        maskedFrame.append(UInt8(ascii: "i") ^ mask[1])
        let decodedMasked = WebSocketFramer.decodeFrames(from: &maskedFrame)
        XCTAssertEqual(decodedMasked.count, 1)
        XCTAssertEqual(String(data: decodedMasked[0].payload, encoding: .utf8), "Hi")
    }

    func testFmp4MuxerBuildsValidIsoBmffBoxes() {
        let muxer = Fmp4Muxer(timescale: 90_000)
        let fakeSps = Data([0x67, 0x64, 0x00, 0x28, 0xAC, 0xD9])
        let fakePps = Data([0x68, 0xEE, 0x3C, 0x80])
        let initSeg = muxer.buildInitSegment(width: 1280, height: 720, sps: fakeSps, pps: fakePps)

        XCTAssertGreaterThan(initSeg.count, 200)
        XCTAssertEqual(String(data: initSeg.subdata(in: 4..<8), encoding: .ascii), "ftyp")
        XCTAssertNotNil(initSeg.range(of: Data("moov".utf8)))
        XCTAssertNotNil(initSeg.range(of: Data("avcC".utf8)))
        XCTAssertNotNil(initSeg.range(of: Data("mvex".utf8)))

        let avccFrame = Data([0x00, 0x00, 0x00, 0x04, 0x65, 0x88, 0x84, 0x21])
        let frag = muxer.buildMediaSegment(avccPayload: avccFrame, durationTicks: 1500, isKeyframe: true)
        XCTAssertEqual(String(data: frag.subdata(in: 4..<8), encoding: .ascii), "moof")
        XCTAssertNotNil(frag.range(of: Data("trun".utf8)))
        XCTAssertNotNil(frag.range(of: Data("mdat".utf8)))
    }

    func testModelsConfigPersistenceAndNetworkUtils() {
        let tmpDir = FileManager.default.temporaryDirectory.appendingPathComponent("jycast_test_\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: tmpDir) }
        let store = ConfigStore(baseDir: tmpDir)
        var prefs = store.load()
        XCTAssertEqual(prefs.accessPin.count, 6)
        prefs.portalConfig.theme = "frost"
        store.save(prefs)
        XCTAssertEqual(store.load().portalConfig.theme, "frost")
        XCTAssertEqual(NetworkUtils.mimeType(forPath: "demo.mp4"), "video/mp4")
        XCTAssertEqual(NetworkUtils.mediaKind(forFileName: "track.flac"), "audio")
    }
}
