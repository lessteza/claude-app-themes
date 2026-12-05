import AppKit
import WebKit

let colorsURL = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent(".claude/coat.json")
// Colors saved before the rename, read when nothing is saved under the new name yet.
let oldColorsURL = FileManager.default.homeDirectoryForCurrentUser
    .appendingPathComponent(".claude/wheat-theme.json")

final class Bridge: NSObject, WKScriptMessageHandler {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let json = message.body as? String else { return }
        var ok = true, msg = ""
        do {
            try FileManager.default.createDirectory(at: colorsURL.deletingLastPathComponent(),
                                                    withIntermediateDirectories: true)
            let obj = try JSONSerialization.jsonObject(with: Data(json.utf8))
            let pretty = try JSONSerialization.data(withJSONObject: obj, options: [.prettyPrinted, .sortedKeys])
            try pretty.write(to: colorsURL, options: .atomic)
        } catch { ok = false; msg = error.localizedDescription }
        let safe = msg.replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "'", with: "\\'")
        message.webView?.evaluateJavaScript("window.__applied(\(ok), '\(safe)')")
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    var window: NSWindow!
    let bridge = Bridge()

    func applicationDidFinishLaunching(_ n: Notification) {
        let ucc = WKUserContentController()
        ucc.add(bridge, name: "apply")
        if let data = (try? Data(contentsOf: colorsURL)) ?? (try? Data(contentsOf: oldColorsURL)), let saved = String(data: data, encoding: .utf8),
           (try? JSONSerialization.jsonObject(with: data)) != nil {
            ucc.addUserScript(WKUserScript(source: "window.__INITIAL__ = \(saved);",
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let cfg = WKWebViewConfiguration()
        cfg.userContentController = ucc
        let web = WKWebView(frame: .zero, configuration: cfg)
        if let page = Bundle.main.url(forResource: "index", withExtension: "html") {
            web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        }
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 980, height: 680),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "Claude Coat"
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("main")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)

// Standard menu so Cmd+Q, Cmd+C and Cmd+V work.
let main = NSMenu()
let appItem = NSMenuItem(); main.addItem(appItem)
let appMenu = NSMenu()
appMenu.addItem(withTitle: "Quit Claude Coat", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
appItem.submenu = appMenu
let editItem = NSMenuItem(); main.addItem(editItem)
let edit = NSMenu(title: "Edit")
edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
editItem.submenu = edit
app.mainMenu = main
app.run()
