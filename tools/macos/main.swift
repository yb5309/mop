import AppKit
import WebKit

@MainActor
final class Simulator: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    private let engine = Process()
    private let input = Pipe()
    private let output = Pipe()
    private let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 880),
                                  styleMask: [.titled, .closable, .miniaturizable, .resizable],
                                  backing: .buffered, defer: false)
    private let web = WKWebView()
    private let home = URL(string: "http://127.0.0.1:39457/mop/")!
    private let checking = ProcessInfo.processInfo.environment["WOWSIMS_DESKTOP_CHECK"] == "1"
    private var quitting = false
    private var activity: NSObjectProtocol?

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Use the bundled artwork even if the Dock cached a previous build's generic icon.
        if let url = Bundle.main.url(forResource: "AppIcon", withExtension: "icns"),
           let icon = NSImage(contentsOf: url) {
            NSApp.applicationIconImage = icon
        }
        let bar = NSMenu()
        NSApp.mainMenu = bar
        func menu(_ name: String) -> NSMenu {
            let parent = bar.addItem(withTitle: name, action: nil, keyEquivalent: "")
            let menu = NSMenu(title: name)
            parent.submenu = menu
            return menu
        }
        let app = menu("WoWSims")
        app.addItem(withTitle: "退出 WoWSims", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let edit = menu("编辑")
        for (label, action, key) in [("撤销","undo:","z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")] {
            edit.addItem(withTitle: label, action: NSSelectorFromString(action), keyEquivalent: key)
        }
        let view = menu("模拟器")
        for (title, action, key) in [("职业首页",#selector(startPage),"1"),("后退",#selector(back),"["),("前进",#selector(forward),"]"),("刷新",#selector(refresh),"r"),("放大",#selector(zoomIn),"="),("缩小",#selector(zoomOut),"-"),("实际大小",#selector(resetZoom),"0")] {
            view.addItem(withTitle: title, action: action, keyEquivalent: key).target = self
        }
        view.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        window.title = "WoWSims · 正在启动原生引擎…"
        window.minSize = NSSize(width: 860, height: 580)
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("WoWSimsMain")
        window.appearance = NSAppearance(named: .darkAqua)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        window.contentView = web
        if checking {
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { self.fail("启动检查超时") }
        } else {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        guard let root = Bundle.main.resourceURL else { return fail("未找到应用资源。") }
        engine.executableURL = Bundle.main.bundleURL.appendingPathComponent("Contents/MacOS/Engine")
        engine.currentDirectoryURL = root
        engine.arguments = ["-desktop"]
        engine.standardInput = input
        engine.standardOutput = output
        engine.qualityOfService = .userInitiated
        var env = ProcessInfo.processInfo.environment
        env["MOP_ACTIVE_CPU"] = String(ProcessInfo.processInfo.activeProcessorCount)
        env["MOP_RAM"] = String(ProcessInfo.processInfo.physicalMemory)
        env["MOP_OS"] = ProcessInfo.processInfo.operatingSystemVersionString
        engine.environment = env
        engine.terminationHandler = { [weak self] _ in
            DispatchQueue.main.async {
                self?.fail("引擎已退出。请检查本机端口 39457 是否被占用。")
            }
        }
        do { try engine.run() } catch { return fail(error.localizedDescription) }
        let reader = output.fileHandleForReading
        Task {
            do {
                for try await line in reader.bytes.lines {
                    if line == "TUNING" {
                        window.title = "正在测量本机模拟速度…"
                    } else if line.hasPrefix("READY 127.0.0.1:39457 ") {
                        window.title = "WoWSims  ·  熊猫人之谜    —    本机离线  ·  \(line.split(separator: " ").last!) 个模拟线程"
                        if checking {
                            web.load(URLRequest(url: home.appendingPathComponent("warrior/fury", isDirectory: true)))
                        } else { startPage() }
                    } else if checking && line == "STATS_READY" {
                        print("PASS: WebKit loaded Fury and the native stats API replied")
                        NSApp.terminate(nil)
                    }
                }
            } catch { fail(error.localizedDescription) }
        }
        activity = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep,
                                                       reason: "本地多核战斗模拟")
    }

    @objc private func startPage() { web.load(URLRequest(url: home)) }
    @objc private func back() { web.goBack() }
    @objc private func forward() { web.goForward() }
    @objc private func refresh() { web.reload() }
    @objc private func zoomIn() { web.pageZoom = min(2, web.pageZoom + 0.1) }
    @objc private func zoomOut() { web.pageZoom = max(0.6, web.pageZoom - 0.1) }
    @objc private func resetZoom() { web.pageZoom = 1 }

    private func fail(_ message: String) {
        guard !quitting else { return }
        quitting = true
        if checking {
            print(message)
            NSApp.terminate(nil)
            return
        }
        let alert = NSAlert()
        alert.messageText = "模拟器无法运行"
        alert.informativeText = message
        alert.runModal()
        NSApp.terminate(nil)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) {
        quitting = true
        if let activity { ProcessInfo.processInfo.endActivity(activity) }
        try? input.fileHandleForWriting.close()
        if engine.isRunning { engine.terminate() }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload || url.scheme == "blob" || url.scheme == "data" {
            return decisionHandler(.download)
        }
        if url.host == home.host && url.port == home.port && url.scheme == home.scheme {
            if action.targetFrame == nil {
                decisionHandler(.cancel)
                web.load(action.request)
                return
            }
            return decisionHandler(.allow)
        }
        if action.navigationType == .linkActivated && url.scheme == "https" { NSWorkspace.shared.open(url) }
        decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping @MainActor @Sendable (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.url : nil) }
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor @Sendable ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.urls : nil) }
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor @Sendable () -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping @MainActor @Sendable (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")
        alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }
}
let application = NSApplication.shared
let simulator = Simulator()
application.setActivationPolicy(.regular)
application.delegate = simulator
application.run()
