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

// Where new versions are published. The app only ever opens this page, never a
// link from the response, and an offline or failed check shows nothing.
let releasesAPI = URL(string: "https://api.github.com/repos/lessteza/claude-app-themes/releases/latest")!
let releasesPage = URL(string: "https://github.com/lessteza/claude-app-themes/releases/latest")!

// "0.10.1" is newer than "0.9.3": compare number by number.
func isNewer(_ remote: String, than local: String) -> Bool {
    let parts = { (v: String) in v.trimmingCharacters(in: CharacterSet(charactersIn: "vV "))
        .split(separator: ".").map { Int($0) ?? 0 } }
    let a = parts(remote), b = parts(local)
    for i in 0..<max(a.count, b.count) {
        let x = i < a.count ? a[i] : 0, y = i < b.count ? b[i] : 0
        if x != y { return x > y }
    }
    return false
}

final class OpenUpdate: NSObject, WKScriptMessageHandler {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        NSWorkspace.shared.open(releasesPage)
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    let bridge = Bridge()
    let openUpdate = OpenUpdate()
    var isLoaded = false
    var newVersion: String?

    // Shows the chip once both the page and the answer from GitHub are in.
    func showUpdateIfReady() {
        guard isLoaded, let v = newVersion, v.allSatisfy({ $0.isNumber || $0 == "." }) else { return }
        web.evaluateJavaScript("window.__update && window.__update('\(v)')")
    }

    func webView(_ w: WKWebView, didFinish _: WKNavigation!) {
        isLoaded = true
        showUpdateIfReady()
    }

    func checkForUpdate() {
        let mine = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "0"
        var req = URLRequest(url: releasesAPI, timeoutInterval: 10)
        req.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        URLSession.shared.dataTask(with: req) { data, _, _ in
            guard let data, let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  let tag = obj["tag_name"] as? String else { return }
            let latest = tag.trimmingCharacters(in: CharacterSet(charactersIn: "vV "))
            guard isNewer(latest, than: mine) else { return }
            NSLog("Claude Coat: version %@ is available (this is %@)", latest, mine)
            DispatchQueue.main.async {
                self.newVersion = latest
                self.showUpdateIfReady()
            }
        }.resume()
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        let ucc = WKUserContentController()
        ucc.add(bridge, name: "apply")
        ucc.add(openUpdate, name: "openUpdate")
        if let data = (try? Data(contentsOf: colorsURL)) ?? (try? Data(contentsOf: oldColorsURL)), let saved = String(data: data, encoding: .utf8),
           (try? JSONSerialization.jsonObject(with: data)) != nil {
            ucc.addUserScript(WKUserScript(source: "window.__INITIAL__ = \(saved);",
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let cfg = WKWebViewConfiguration()
        cfg.userContentController = ucc
        web = WKWebView(frame: .zero, configuration: cfg)
        web.navigationDelegate = self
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
        checkForUpdate()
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
