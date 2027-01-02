import UIKit
import WebKit
import AVFoundation

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Preserve the user's silent switch and audio focus; no background audio permission.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = GameViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    private var server: GameHTTPServer?
    private var webView: WKWebView!
    private let statusLabel = UILabel()
    private let retry = UIButton(type: .system)
    private var entryURL: URL?
    private var lastLocalURL: URL?
    private var recovering = false
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var shouldAutorotate: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.024, green: 0.032, blue: 0.043, alpha: 1)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        // The game already gates sound on the first input. Keep WebKit's user gesture policy for unmuted playback.
        config.mediaTypesRequiringUserActionForPlayback = [.audio]
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        webView = WKWebView(frame: .zero, configuration: config)
        webView.translatesAutoresizingMaskIntoConstraints = false
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = view.backgroundColor
        webView.scrollView.backgroundColor = view.backgroundColor
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.showsHorizontalScrollIndicator = false
        webView.scrollView.showsVerticalScrollIndicator = false
        webView.allowsBackForwardNavigationGestures = false
        view.addSubview(webView)
        NSLayoutConstraint.activate([webView.leadingAnchor.constraint(equalTo: view.leadingAnchor), webView.trailingAnchor.constraint(equalTo: view.trailingAnchor), webView.topAnchor.constraint(equalTo: view.topAnchor), webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)])
        statusLabel.text = "جاري تشغيل قفار…"
        statusLabel.textColor = .white
        statusLabel.font = .systemFont(ofSize: 19, weight: .semibold)
        statusLabel.textAlignment = .center
        statusLabel.numberOfLines = 0
        retry.setTitle("إعادة المحاولة", for: .normal)
        retry.tintColor = UIColor(red: 1, green: 0.65, blue: 0.18, alpha: 1)
        retry.addTarget(self, action: #selector(retryLoad), for: .touchUpInside)
        retry.isHidden = true
        let stack = UIStackView(arrangedSubviews: [statusLabel, retry]); stack.axis = .vertical; stack.spacing = 20
        stack.translatesAutoresizingMaskIntoConstraints = false; view.addSubview(stack)
        NSLayoutConstraint.activate([stack.centerXAnchor.constraint(equalTo: view.centerXAnchor), stack.centerYAnchor.constraint(equalTo: view.centerYAnchor), stack.leadingAnchor.constraint(greaterThanOrEqualTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24), stack.trailingAnchor.constraint(lessThanOrEqualTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24)])
        launchGame()
    }
    private func launchGame() {
        statusLabel.isHidden = false; retry.isHidden = true; statusLabel.text = "جاري تشغيل قفار…"
        guard let root = Bundle.main.url(forResource: "Game", withExtension: nil), FileManager.default.fileExists(atPath: root.appendingPathComponent("index.html").path) else { showError("ملفات اللعبة غير موجودة في التطبيق."); return }
        do {
            let manifest = try JSONSerialization.jsonObject(with: Data(contentsOf: root.appendingPathComponent("offline-manifest.json"))) as? [String: Any]
            let version = manifest?["version"] as? String ?? "bundled"
            let server = try GameHTTPServer(root: root, version: version)
            self.server = server
            var url = URLComponents(string: "http://127.0.0.1:\(GameHTTPServer.port)/")!
            url.queryItems = [URLQueryItem(name: "native", value: "1"), URLQueryItem(name: "offline", value: "1"), URLQueryItem(name: "pack", value: version)]
            entryURL = url.url
            server.start { [weak self] result in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    switch result {
                    case .success: self.reloadGame()
                    case .failure: self.showError("تعذر فتح ملفات اللعبة محليًا. أعد المحاولة.")
                    }
                }
            }
        } catch { showError("تعذر قراءة حزمة قفار. أعد تثبيت الإصدار الصحيح.") }
    }
    private func reloadGame() {
        guard let url = lastLocalURL ?? entryURL else { return }
        webView.load(URLRequest(url: url, cachePolicy: .reloadRevalidatingCacheData, timeoutInterval: 30))
    }
    @objc private func retryLoad() {
        retry.isHidden = true; recovering = false
        if server?.ready == true { reloadGame() } else { server?.stop(); server = nil; launchGame() }
    }
    private func showError(_ text: String) { statusLabel.text = text; statusLabel.isHidden = false; retry.isHidden = false }
    private func local(_ url: URL?) -> Bool { url?.scheme == "http" && url?.host == "127.0.0.1" && url?.port == Int(GameHTTPServer.port) }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // All game files and its iframe share one loopback origin. Do not open arbitrary external pages inside the game.
        if local(action.request.url) || action.request.url?.absoluteString == "about:blank" { decisionHandler(.allow); return }
        if action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) { if local(webView.url) { lastLocalURL = webView.url } }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        statusLabel.isHidden = true; retry.isHidden = true; recovering = false
        if ProcessInfo.processInfo.environment["QAFAR_NATIVE_SMOKE"] == "1" { probeBundledWorld(attempt: 0) }
    }
    private func probeBundledWorld(attempt: Int) {
        guard attempt < 45 else { NSLog("QAFAR_NATIVE_WORLD_TIMEOUT"); return }
        let js = "(()=>{try{const w=document.querySelector('iframe')?.contentWindow;return !!(w&&w.QafarOffline?.active&&w.document.readyState==='complete'&&w.document.querySelector('canvas'))}catch(_){return false}})()"
        webView.evaluateJavaScript(js) { [weak self] result, _ in
            if (result as? Bool) == true { NSLog("QAFAR_NATIVE_WORLD_READY"); return }
            DispatchQueue.main.asyncAfter(deadline: .now()+3) { self?.probeBundledWorld(attempt: attempt+1) }
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showError("تعذر بدء اللعبة. جرّب مرة ثانية.") }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { showError("توقف تحميل اللعبة. جرّب مرة ثانية.") }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if recovering { showError("الذاكرة غير كافية لإعادة التشغيل. أغلق التطبيقات الأخرى ثم أعد المحاولة."); return }
        recovering = true; statusLabel.text = "استعادة اللعبة…"; statusLabel.isHidden = false; reloadGame()
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.navigationType == .linkActivated, let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
}
