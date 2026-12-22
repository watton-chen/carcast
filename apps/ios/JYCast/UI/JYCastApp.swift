import SwiftUI

@main
public struct JYCastApp: App {
    @StateObject private var appState = AppState()

    public init() {}

    public var body: some Scene {
        WindowGroup {
            MainTabView()
                .environmentObject(appState)
                .onAppear {
                    if !appState.needsPrivacyConsent && !appState.isRunning {
                        appState.server.start()
                    }
                }
        }
    }
}
