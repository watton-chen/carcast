import PhotosUI
import ReplayKit
import SwiftUI
import UniformTypeIdentifiers

/// Embeds Apple's native RPSystemBroadcastPickerView transparently over our custom SwiftUI card
/// so one tap opens the iOS system screen-broadcast sheet targeting JYCastBroadcast.
public struct SystemBroadcastPickerOverlay: UIViewRepresentable {
    public let preferredExtension: String

    public init(preferredExtension: String = AppMeta.broadcastBundleId) {
        self.preferredExtension = preferredExtension
    }

    public func makeUIView(context: Context) -> RPSystemBroadcastPickerView {
        let picker = RPSystemBroadcastPickerView(frame: CGRect(x: 0, y: 0, width: 320, height: 120))
        picker.preferredExtension = preferredExtension
        picker.showsMicrophoneButton = false
        for subview in picker.subviews {
            if let btn = subview as? UIButton {
                btn.setImage(nil, for: .normal)
                btn.setTitle(nil, for: .normal)
                btn.backgroundColor = .clear
            }
        }
        return picker
    }

    public func updateUIView(_ uiView: RPSystemBroadcastPickerView, context: Context) {
        uiView.preferredExtension = preferredExtension
    }
}

/// Native multi-select PHPicker supporting photos, GIFs, and MP4/MOV video wallpapers (up to 30).
public struct WallpaperMediaPicker: UIViewControllerRepresentable {
    public let maxCount: Int
    public let onPickedFiles: ([URL]) -> Void

    public init(maxCount: Int = 30, onPickedFiles: @escaping ([URL]) -> Void) {
        self.maxCount = maxCount
        self.onPickedFiles = onPickedFiles
    }

    public func makeCoordinator() -> Coordinator {
        Coordinator(onPickedFiles: onPickedFiles)
    }

    public func makeUIViewController(context: Context) -> PHPickerViewController {
        var cfg = PHPickerConfiguration(photoLibrary: .shared())
        cfg.selectionLimit = maxCount
        cfg.filter = .any(of: [.images, .videos])
        cfg.preferredAssetRepresentationMode = .current
        let picker = PHPickerViewController(configuration: cfg)
        picker.delegate = context.coordinator
        return picker
    }

    public func updateUIViewController(_ uiViewController: PHPickerViewController, context: Context) {}

    public final class Coordinator: NSObject, PHPickerViewControllerDelegate {
        private let onPickedFiles: ([URL]) -> Void

        init(onPickedFiles: @escaping ([URL]) -> Void) {
            self.onPickedFiles = onPickedFiles
        }

        public func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
            picker.dismiss(animated: true)
            guard !results.isEmpty else { return }

            let group = DispatchGroup()
            let lock = NSLock()
            var copiedURLs: [URL] = []

            for result in results {
                let provider = result.itemProvider
                let targetType: UTType
                if provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier) {
                    targetType = .movie
                } else if provider.hasItemConformingToTypeIdentifier(UTType.gif.identifier) {
                    targetType = .gif
                } else {
                    targetType = .image
                }

                group.enter()
                provider.loadFileRepresentation(forTypeIdentifier: targetType.identifier) { url, _ in
                    defer { group.leave() }
                    guard let url else { return }
                    let ext = url.pathExtension.isEmpty ? (targetType == .movie ? "mp4" : targetType == .gif ? "gif" : "jpg") : url.pathExtension
                    let dst = FileManager.default.temporaryDirectory
                        .appendingPathComponent("jy_pick_\(UUID().uuidString).\(ext)")
                    if (try? FileManager.default.copyItem(at: url, to: dst)) != nil {
                        lock.lock()
                        copiedURLs.append(dst)
                        lock.unlock()
                    }
                }
            }

            group.notify(queue: .main) {
                self.onPickedFiles(copiedURLs)
            }
        }
    }
}

/// Native UIDocumentPickerViewController wrapper for folders (Media Library) or single HTML files.
public struct DocumentPickerSheet: UIViewControllerRepresentable {
    public let contentTypes: [UTType]
    public let onPick: (URL) -> Void

    public init(contentTypes: [UTType], onPick: @escaping (URL) -> Void) {
        self.contentTypes = contentTypes
        self.onPick = onPick
    }

    public func makeCoordinator() -> Coordinator {
        Coordinator(onPick: onPick)
    }

    public func makeUIViewController(context: Context) -> UIDocumentPickerViewController {
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: contentTypes, asCopy: false)
        picker.allowsMultipleSelection = false
        picker.delegate = context.coordinator
        return picker
    }

    public func updateUIViewController(_ uiViewController: UIDocumentPickerViewController, context: Context) {}

    public final class Coordinator: NSObject, UIDocumentPickerDelegate {
        private let onPick: (URL) -> Void

        init(onPick: @escaping (URL) -> Void) {
            self.onPick = onPick
        }

        public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
            if let first = urls.first {
                onPick(first)
            }
        }
    }
}
