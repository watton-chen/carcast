import AVFoundation
import Foundation
import MediaPlayer
import UIKit

/// Bridges iOS system music player metadata & transport commands to JY Cast Car-Web vinyl turntable.
public final class NowPlayingBridge: @unchecked Sendable {
    private let lock = NSLock()
    private var cachedArtId: String = ""
    private var cachedArtJpeg: Data?

    public init() {}

    public func currentNowPlaying() -> NowPlayingDTO {
        let player = MPMusicPlayerController.systemMusicPlayer
        let state = player.playbackState
        let item = player.nowPlayingItem

        if let item {
            let title = item.title ?? ""
            let artist = item.artist ?? item.albumTitle ?? ""
            let isPlaying = (state == .playing)
            let isActive = !title.isEmpty && (state == .playing || state == .paused || state == .interrupted)
            let durationMs = Int64(max(0, item.playbackDuration) * 1000)
            let posRaw = player.currentPlaybackTime
            let posMs = posRaw.isFinite && posRaw >= 0 ? Int64(posRaw * 1000) : 0

            var artUrl = ""
            let itemKey = "\(item.persistentID)"
            if let artwork = item.artwork {
                lock.lock()
                if cachedArtId != itemKey {
                    if let img = artwork.image(at: CGSize(width: 320, height: 320)),
                       let jpg = img.jpegData(compressionQuality: 0.85) {
                        cachedArtId = itemKey
                        cachedArtJpeg = jpg
                    } else {
                        cachedArtId = itemKey
                        cachedArtJpeg = nil
                    }
                }
                if cachedArtJpeg != nil {
                    artUrl = "/api/now-playing/art?v=\(itemKey)"
                }
                lock.unlock()
            }

            if isActive {
                return NowPlayingDTO(
                    active: true,
                    playing: isPlaying,
                    title: title,
                    artist: artist,
                    packageName: "com.apple.Music",
                    positionMs: posMs,
                    durationMs: durationMs,
                    artworkUrl: artUrl
                )
            }
        }

        // Fallback: detect if third-party audio (e.g. NetEase / QQ / Soda Music) is actively playing via AVAudioSession
        if AVAudioSession.sharedInstance().isOtherAudioPlaying {
            return NowPlayingDTO(
                active: true,
                playing: true,
                title: "iPhone 媒体播放中",
                artist: "已连接音频 · 支持车载蓝牙与切歌",
                packageName: "ios.audio",
                positionMs: 0,
                durationMs: 0,
                artworkUrl: ""
            )
        }

        return NowPlayingDTO(active: false, playing: false)
    }

    public func currentArtworkJpeg() -> Data? {
        lock.lock()
        defer { lock.unlock() }
        return cachedArtJpeg
    }

    @discardableResult
    public func handleMediaControl(code: String) -> Bool {
        let player = MPMusicPlayerController.systemMusicPlayer
        switch code {
        case "MEDIA_PLAY_PAUSE", "SPACE":
            if player.playbackState == .playing {
                player.pause()
            } else {
                player.play()
            }
            return true
        case "MEDIA_NEXT":
            player.skipToNextItem()
            return true
        case "MEDIA_PREV":
            player.skipToPreviousItem()
            return true
        default:
            return false
        }
    }
}
