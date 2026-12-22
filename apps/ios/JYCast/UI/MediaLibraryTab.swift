import SwiftUI
import UniformTypeIdentifiers

public struct MediaLibraryTab: View {
    @EnvironmentObject private var appState: AppState
    public let palette: JYPalette
    @State private var showFolderPicker = false

    public init(palette: JYPalette) {
        self.palette = palette
    }

    public var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 14) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("本地影音媒体库")
                        .font(.system(size: 26, weight: .bold))
                        .foregroundColor(palette.textPrimary)
                    Text("授权 iPhone「文件」App 文件夹，车机 60fps 硬件直解播放")
                        .font(.system(size: 12))
                        .foregroundColor(palette.textSecondary)
                }

                JYCard(palette: palette) {
                    VStack(alignment: .leading, spacing: 12) {
                        HStack {
                            VStack(alignment: .leading, spacing: 3) {
                                Text("已授权影音目录（\(appState.prefs.mediaRoots.count)）")
                                    .font(.system(size: 15, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("支持 MP4 / MOV / MKV / FLAC / MP3 原画直放与 HTTP 206 拖拽进度")
                                    .font(.system(size: 11.5))
                                    .foregroundColor(palette.textSecondary)
                            }
                            Spacer()
                        }

                        if appState.prefs.mediaRoots.isEmpty {
                            VStack(spacing: 8) {
                                Image(systemName: "folder.badge.plus")
                                    .font(.system(size: 30))
                                    .foregroundColor(palette.accentBright)
                                Text("暂未添加本地影音目录")
                                    .font(.system(size: 14, weight: .semibold))
                                    .foregroundColor(palette.textPrimary)
                                Text("点击下方按钮选择「我的 iPhone」中的电影或无损音乐文件夹")
                                    .font(.system(size: 12))
                                    .foregroundColor(palette.textSecondary)
                                    .multilineTextAlignment(.center)
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 20)
                            .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(palette.cardSubtle))
                        } else {
                            ForEach(appState.prefs.mediaRoots) { root in
                                HStack(spacing: 12) {
                                    Image(systemName: "folder.fill")
                                        .foregroundColor(palette.emerald)
                                        .frame(width: 34, height: 34)
                                        .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(palette.emerald.opacity(0.15)))
                                    Text(root.name)
                                        .font(.system(size: 14.5, weight: .semibold))
                                        .foregroundColor(palette.textPrimary)
                                    Spacer()
                                    Button {
                                        appState.removeMediaRoot(id: root.id)
                                    } label: {
                                        Image(systemName: "trash")
                                            .foregroundColor(palette.danger)
                                    }
                                    .buttonStyle(.plain)
                                }
                                .padding(12)
                                .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(palette.cardSubtle))
                            }
                        }

                        Button {
                            showFolderPicker = true
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "plus.circle.fill")
                                Text("选择本地电影 / 音乐文件夹")
                                    .font(.system(size: 14, weight: .semibold))
                            }
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 12)
                            .background(Capsule().fill(LinearGradient(colors: [Color(red: 0.22, green: 0.74, blue: 0.97), Color(red: 0.31, green: 0.27, blue: 0.90)], startPoint: .leading, endPoint: .trailing)))
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(16)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 10)
            .padding(.bottom, 18)
        }
        .sheet(isPresented: $showFolderPicker) {
            DocumentPickerSheet(contentTypes: [.folder]) { url in
                appState.addMediaRoot(url: url)
            }
        }
    }
}
