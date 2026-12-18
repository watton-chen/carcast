import SwiftUI

@main
struct CarCastMacApp: App {
    @StateObject private var vm = AppViewModel()

    var body: some Scene {
        WindowGroup("JY Cast") {
            ContentView(vm: vm)
        }

        MenuBarExtra("JY Cast", systemImage: vm.isCasting ? "tv.fill" : "tv") {
            Text("车机地址：\(vm.primaryURL)")
            Divider()
            Button(vm.isCasting ? "停止投屏" : "开始投屏") {
                Task {
                    if vm.isCasting { await vm.stopCasting() } else { await vm.startCasting() }
                }
            }
            Button("复制车机访问地址") {
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(vm.primaryURL, forType: .string)
            }
            Divider()
            Button("退出 JY Cast") {
                vm.stopServer()
                NSApplication.shared.terminate(nil)
            }
        }
    }
}
