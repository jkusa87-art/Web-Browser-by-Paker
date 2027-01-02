package io.github.jkusa87art.webbrowser

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.app.Dialog
import android.app.role.RoleManager
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Base64
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.URLUtil
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.ContentBlocking
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSessionSettings
import org.mozilla.geckoview.GeckoView
import org.mozilla.geckoview.MediaSession
import org.mozilla.geckoview.StorageController
import org.mozilla.geckoview.WebExtension
import org.mozilla.geckoview.WebExtensionController
import org.mozilla.geckoview.WebRequestError
import org.mozilla.geckoview.WebResponse
import java.io.File
import java.io.InputStream
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.atomic.AtomicInteger
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Bezpieczna Przeglądarka by Paker na Androida. Okno programu (assets/ui) to WebView bez dostępu do internetu poza pakersoft.com,
 * a strony pokazuje silnik Firefoksa (GeckoView) z wbudowanym uBlock Origin i strażnikiem przed oszustwami (assets/straznik).
 */
class MainActivity : Activity() {
    private class Tab(val n: Int, val session: GeckoSession, val ctx: String, val priv: Boolean) { var kept = false; var url = ""; var action: WebExtension.Action? = null; var desktop = false; var state: GeckoSession.SessionState? = null; var live = false; var from = 0L }
    /** Uśpiona karta: bez silnika, z zapamiętaną historią Wstecz/Dalej, przewinięciem i formularzami. */
    private class Nap(val state: GeckoSession.SessionState, val desktop: Boolean)
    private val naps = HashMap<Int, Nap>()
    private class Load(val o: JSONObject) { @Volatile var cancel = false }

    companion object {
        private const val TAG = "PakerWeb"
        private var goneAt = -60_000L
        private var runtime: GeckoRuntime? = null
        private var ublock: WebExtension? = null
        private var guard: WebExtension? = null
        private var port: WebExtension.Port? = null
        private val META = Regex("(^|\\.)(facebook|instagram|messenger|threads|meta|fbcdn|fbsbx|cdninstagram|fb)\\.(com|net|me)$")
        private val RISKY = Regex("\\.(apk|apks|xapk|exe|msi|bat|cmd|com|scr|ps1|vbs|js|jse|wsf|hta|lnk|reg|jar|deb|rpm|sh|run|appimage|iso|dll)$", RegexOption.IGNORE_CASE)
        private val DNS = mapOf("quad9" to "https://dns.quad9.net/dns-query", "cloudflare" to "https://mozilla.cloudflare-dns.com/dns-query", "adguard" to "https://dns.adguard-dns.com/dns-query")
    }

    private val main = Handler(Looper.getMainLooper())
    private lateinit var web: WebView
    private lateinit var gecko: GeckoView
    private lateinit var stage: FrameLayout
    private val tabs = HashMap<Int, Tab>()
    private val ids = AtomicInteger(1)
    private val asks = HashMap<Int, (Boolean) -> Unit>()
    private val loads = LinkedHashMap<String, Load>()
    private var shown = 0
    private var fullTab = 0
    private var box = intArrayOf(0, 0, 0, 0)
    private var family = false
    private var fbBox = true
    private var started = false
    private var pending: String? = null
    private var defaultAction: WebExtension.Action? = null
    private var popup: Dialog? = null
    private var over = false
    private var typing = false
    private lateinit var vault: Vault
    private class Frame(val f: Int, val n: Int, val url: String, val port: WebExtension.Port)
    private val frames = HashMap<Int, Frame>()
    private var picked: Uri? = null
    private var pickJob = 0
    private var secret = ""
    private val screen = object : android.content.BroadcastReceiver() { override fun onReceive(c: android.content.Context?, i: Intent?) { vault.lock(); event("screenoff") } }
    private var permission: ((Boolean) -> Unit)? = null
    private var files: ((List<Uri>) -> Unit)? = null

    /* ───── okno ───── */
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        vault = Vault(this); registerReceiver(screen, android.content.IntentFilter(Intent.ACTION_SCREEN_OFF)); readLoads()
        web = object : WebView(this) {
            /** Klawiatura telewizora stoi w kolejce przed programem i potrafi zabrać OK, więc przy naszych literach klawisze pilota łapiemy jeszcze przed nią. */
            override fun dispatchKeyEventPreIme(e: android.view.KeyEvent): Boolean = letters(e) || super.dispatchKeyEventPreIme(e)
        }; gecko = GeckoView(this); stage = FrameLayout(this)
        val fill = ViewGroup.LayoutParams.MATCH_PARENT
        stage.addView(gecko, FrameLayout.LayoutParams(1, 1)); stage.addView(web, FrameLayout.LayoutParams(fill, fill)); gecko.visibility = View.GONE
        web.setBackgroundColor(Color.TRANSPARENT); web.overScrollMode = View.OVER_SCROLL_NEVER
        web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; allowContentAccess = false; textZoom = 100; setNeedInitialFocus(false) /* bez tego WebView po użyciu pilota przeskakuje na pierwszy element i czyści pasek adresu */; setSupportZoom(false) }
        web.webViewClient = object : WebViewClient() {
            /* Gdy systemowi zabraknie pamięci, zamyka proces strony. Bez tej obsługi Android zamykał wtedy cały program. */
            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                android.util.Log.w("PakerWeb", "WebView renderer gone, crash=" + detail.didCrash())
                (view.parent as? android.view.ViewGroup)?.removeView(view)
                started = false; gone = true; if (onScreen) window.decorView.post { revive() }
                return true
            }
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean = r.url.scheme != "file"
        }
        web.webChromeClient = object : WebChromeClient() { override fun onConsoleMessage(m: ConsoleMessage): Boolean { if (m.messageLevel() == ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, "okno: " + m.message()); return true } }
        web.addJavascriptInterface(Native(), "PakerNative"); web.addJavascriptInterface(PakerFolder.Js(this), "PakerFolderAndroid")
        val outer = FrameLayout(this); outer.addView(PakerEdge.wrap(this, stage), FrameLayout.LayoutParams(fill, fill))
        outer.setOnApplyWindowInsetsListener { v, i ->
            if (fullTab != 0) v.setPadding(0, 0, 0, 0)
            else if (Build.VERSION.SDK_INT >= 30) { val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime()); v.setPadding(b.left, maxOf(b.top, i.getInsets(WindowInsets.Type.displayCutout()).top), b.right, b.bottom) } // zaraz po starcie system potrafi podać pasek stanu niższy niż wycięcie na aparat
            else if (Build.VERSION.SDK_INT >= 35) @Suppress("DEPRECATION") v.setPadding(i.systemWindowInsetLeft, i.systemWindowInsetTop, i.systemWindowInsetRight, i.systemWindowInsetBottom)
            i
        }
        if (Build.VERSION.SDK_INT >= 30) window.setDecorFitsSystemWindows(false)
        setContentView(outer); if (tv) cursor
        if (Build.VERSION.SDK_INT >= 33) onBackInvokedDispatcher.registerOnBackInvokedCallback(0) { back() }
        engine(); link(intent); web.loadUrl("file:///android_asset/ui/index.html")
    }

    private var gone = false
    /** Okno od nowa: od razu, gdy je widać, a w tle dopiero po powrocie. */
    private fun revive() {
        if (!gone || isFinishing || isDestroyed) return
        gone = false; val now = android.os.SystemClock.elapsedRealtime(); val again = now - goneAt < 10_000; goneAt = now
        if (again) finish() else recreate() // pada raz za razem: nie kręcimy się w kółko
    }
    private var onScreen = false
    override fun onStart() { super.onStart(); onScreen = true; if (gone) window.decorView.post { revive() } }
    override fun onStop() { onScreen = false; super.onStop() }

    /** Telewizor albo przystawka: bez ekranu dotykowego, sterowanie pilotem. */
    private val tv by lazy { val c = resources.configuration; (c.uiMode and android.content.res.Configuration.UI_MODE_TYPE_MASK) == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION || c.touchscreen == android.content.res.Configuration.TOUCHSCREEN_NOTOUCH || !packageManager.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN) || intent.getBooleanExtra("tv", false) }
    /** Kulka sterowana pilotem; strona przewija się na jej środku, żeby pasek programu nie przeszkadzał. */
    private val cursor by lazy { PakerCursor(this) { if (gecko.visibility == View.VISIBLE && !over) IntArray(2).let { gecko.getLocationInWindow(it); floatArrayOf(it[0] + gecko.width / 2f, it[1] + gecko.height / 2f) } else null } }
    /** Przycisk Menu na pilocie otwiera menu programu. */
    override fun dispatchKeyEvent(e: android.view.KeyEvent): Boolean {
        if (tv && e.keyCode == android.view.KeyEvent.KEYCODE_MENU && fullTab == 0) { if (e.action == android.view.KeyEvent.ACTION_DOWN) event("bar"); return true }
        if (letters(e) || (tv && !typing && cursor.key(e))) return true
        return super.dispatchKeyEvent(e)
    }

    /** Klawiatura z literami: strzałki i OK idą prosto do niej, z pominięciem wszystkiego po drodze. */
    private fun letters(e: android.view.KeyEvent): Boolean {
        if (!tv || !typing) return false
        val k = when (e.keyCode) { android.view.KeyEvent.KEYCODE_DPAD_UP -> "up"; android.view.KeyEvent.KEYCODE_DPAD_DOWN -> "down"; android.view.KeyEvent.KEYCODE_DPAD_LEFT -> "left"; android.view.KeyEvent.KEYCODE_DPAD_RIGHT -> "right"; android.view.KeyEvent.KEYCODE_DPAD_CENTER, android.view.KeyEvent.KEYCODE_ENTER, android.view.KeyEvent.KEYCODE_NUMPAD_ENTER, android.view.KeyEvent.KEYCODE_BUTTON_A -> "ok"; else -> return false }
        if (e.action == android.view.KeyEvent.ACTION_DOWN) web.evaluateJavascript("window.PakerKlawiatura&&PakerKlawiatura.key('$k',${e.repeatCount > 0})", null)
        return true
    }

    override fun onNewIntent(i: Intent) { super.onNewIntent(i); setIntent(i); if (!gone) link(i) } // po braku pamięci adres otworzy nowe okno
    private fun link(i: Intent?) {
        val u = when (i?.action) { Intent.ACTION_VIEW -> i.dataString; Intent.ACTION_WEB_SEARCH -> i.getStringExtra("query"); Intent.ACTION_SEND -> i.getStringExtra(Intent.EXTRA_TEXT)?.let { t -> Regex("https?://\\S+").find(t)?.value ?: t }; else -> null } ?: return
        if (i?.flags?.and(Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 || u.length > 8000) return
        if (i?.getBooleanExtra("paker.otwarte", false) == true) return // okno wczytane od nowa nie otwiera tego samego adresu drugi raz
        i?.putExtra("paker.otwarte", true); if (started) event("intent", json("url" to u)) else pending = u
    }
    @Deprecated("Deprecated in Java") @SuppressLint("MissingSuperCall") override fun onBackPressed() { back() }
    private fun back() { val f = tabs[fullTab]; if (f != null) f.session.exitFullScreen() else event("back") }
    override fun onResume() { super.onResume(); event("resume"); for (t in longArrayOf(300, 2000)) main.postDelayed({ window.decorView.requestApplyInsets() }, t) }
    override fun onPause() { event("pause"); super.onPause() }
    override fun onDestroy() { unregisterReceiver(screen); vault.lock(); popup?.dismiss(); gecko.releaseSession(); tabs.values.forEach { it.session.close() }; tabs.clear(); web.destroy(); super.onDestroy() }

    private fun json(vararg p: Pair<String, Any?>) = JSONObject().apply { p.forEach { (k, v) -> put(k, v ?: JSONObject.NULL) } }
    private fun event(name: String, d: JSONObject = JSONObject()) = main.post { if (!isDestroyed) web.evaluateJavascript("window.PakerEvent&&PakerEvent(${JSONObject.quote(name)},$d)", null) }
    private fun tell(n: Int, vararg p: Pair<String, Any?>) = event("tab", json("n" to n, *p))
    private fun ask(d: JSONObject, f: (Boolean) -> Unit) { val id = ids.getAndIncrement(); asks[id] = f; event("ask", d.put("id", id)) }

    private fun place() {
        val t = tabs[shown]; val full = fullTab != 0 && fullTab == shown
        if (t == null) { gecko.visibility = View.GONE; order(); return }
        if (gecko.session !== t.session) { val old = tabs.values.find { it.session === gecko.session }; gecko.releaseSession(); old?.session?.setActive(false); gecko.setSession(t.session); t.session.setActive(true); runtime?.webExtensionController?.let { c -> old?.let { c.setTabActive(it.session, false) }; c.setTabActive(t.session, true) } }
        gecko.layoutParams = if (full) FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT) else FrameLayout.LayoutParams(maxOf(1, box[2]), maxOf(1, box[3])).apply { leftMargin = box[0]; topMargin = box[1] }
        gecko.visibility = View.VISIBLE; order()
    }
    /** Strona jest na wierzchu i dostaje dotyk; okno programu wychodzi nad nią tylko na czas menu, pytania lub podpowiedzi. */
    private fun order() { val top = if (tabs[shown] != null && (!over || (fullTab != 0 && fullTab == shown))) gecko else web; if (stage.getChildAt(stage.childCount - 1) !== top) top.bringToFront() }
    private fun fullScreen(n: Int, on: Boolean) {
        fullTab = if (on) n else 0; if (tv) { cursor.film = on; if (on) gecko.requestFocus() }; event("full", json("on" to on))
        if (Build.VERSION.SDK_INT >= 30) window.insetsController?.let { if (on) { it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE; it.hide(WindowInsets.Type.systemBars()) } else it.show(WindowInsets.Type.systemBars()) }
        else @Suppress("DEPRECATION") { window.decorView.systemUiVisibility = if (on) View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY else 0 }
        window.decorView.requestApplyInsets(); place()
    }

    /* ───── silnik ───── */
    private fun engine() {
        val r = runtime ?: GeckoRuntime.create(applicationContext, GeckoRuntimeSettings.Builder()
            .remoteDebuggingEnabled(false).aboutConfigEnabled(false).consoleOutput(false).globalPrivacyControlEnabled(true).loginAutofillEnabled(true).webManifest(false)
            .preferredColorScheme(GeckoRuntimeSettings.COLOR_SCHEME_SYSTEM)
            .contentBlocking(ContentBlocking.Settings.Builder().antiTracking(ContentBlocking.AntiTracking.DEFAULT).cookieBehavior(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS).cookieBehaviorPrivateMode(ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS).queryParameterStrippingEnabled(true).queryParameterStrippingPrivateBrowsingEnabled(true).queryParameterStrippingStripList("fbclid", "gclid", "dclid", "msclkid", "mc_eid", "igshid", "yclid", "twclid", "ttclid", "wbraid", "gbraid", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content").build())
            .build()).also { runtime = it; main.post { try { it.warmUp() } catch (e: Exception) { /* zrobi to pierwsza strona */ } } } // proces stron rusza od razu, a nie dopiero po wpisaniu adresu
        val c = r.webExtensionController
        c.ensureBuiltIn("resource://android/assets/ublock/", "uBlock0@raymondhill.net").accept({ e -> if (e != null) { ublock = e; c.setAllowedInPrivateBrowsing(e, true); e.setActionDelegate(actions(0)); tabs.values.forEach { t -> t.session.webExtensionController.setActionDelegate(e, actions(t.n)) }; Log.i(TAG, "uBlock " + e.metaData.version) } }, { Log.e(TAG, "uBlock", it) })
        c.ensureBuiltIn("resource://android/assets/straznik/", "straznik@pakersoft.com").accept({ e -> if (e != null) { guard = e; c.setAllowedInPrivateBrowsing(e, true); e.setMessageDelegate(messages, "paker"); tabs.values.forEach { t -> t.session.webExtensionController.setMessageDelegate(e, forms(t.n), "paker") }; Log.i(TAG, "strażnik " + e.metaData.version) } }, { Log.e(TAG, "strażnik", it) })
    }
    private val messages = object : WebExtension.MessageDelegate {
        override fun onConnect(p: WebExtension.Port) { port = p; p.setDelegate(object : WebExtension.PortDelegate { override fun onPortMessage(m: Any, p: WebExtension.Port) { (m as? JSONObject)?.let { if (it.optString("type") != "parent") Log.i(TAG, "strażnik: $it"); event("ext", it) } }
            override fun onDisconnect(p: WebExtension.Port) { if (port === p) port = null } }) }
    }
    /** Formularze logowania: każda ramka strony ma własne połączenie, a jej adres podaje silnik. */
    private fun forms(n: Int) = object : WebExtension.MessageDelegate {
        override fun onConnect(p: WebExtension.Port) {
            val x = Frame(ids.getAndIncrement(), n, p.sender.url, p); frames[x.f] = x
            p.setDelegate(object : WebExtension.PortDelegate {
                override fun onPortMessage(m: Any, port: WebExtension.Port) { val o = m as? JSONObject ?: return; when (o.optString("type")) { "pw-form" -> { Log.i(TAG, "formularz: " + o.optString("d")); event("pwform", json("n" to n, "f" to x.f, "url" to x.url, "kind" to o.optString("d"))) }; "pw-typed" -> event("pwtyped", json("n" to n, "f" to x.f, "on" to o.optBoolean("d"))); "pw-save" -> event("pwsave", json("n" to n, "f" to x.f, "url" to x.url, "d" to o.optJSONObject("d"))) } }
                override fun onDisconnect(port: WebExtension.Port) { frames.remove(x.f); event("pwtyped", json("n" to n, "f" to x.f, "on" to false)); event("pwform", json("n" to n, "f" to x.f, "kind" to "")) }
            })
        }
    }
    private fun actions(n: Int) = object : WebExtension.ActionDelegate {
        override fun onBrowserAction(e: WebExtension, s: GeckoSession?, a: WebExtension.Action) { if (s == null) { defaultAction = a; return }; val t = tabs[n] ?: return; t.action = a; tell(n, "blocked" to count(a.badgeText)) }
        override fun onTogglePopup(e: WebExtension, a: WebExtension.Action): GeckoResult<GeckoSession>? = popup()
        override fun onOpenPopup(e: WebExtension, a: WebExtension.Action): GeckoResult<GeckoSession>? = popup()
    }
    private fun count(s: String?): Int { val t = s.orEmpty().trim(); val x = Regex("[\\d.]+").find(t)?.value?.toDoubleOrNull() ?: return 0; return (x * if (t.endsWith("k", true)) 1000 else 1).toInt() }
    private fun popup(): GeckoResult<GeckoSession> { // okienko uBlock Origin: duży wyłącznik działa tylko dla tej strony
        popup?.dismiss(); val s = GeckoSession(); val v = GeckoView(this); val d = Dialog(this); val dp = resources.displayMetrics.density
        s.contentDelegate = object : GeckoSession.ContentDelegate { override fun onCloseRequest(session: GeckoSession) { d.dismiss() } }
        s.open(runtime!!); v.setSession(s); d.setContentView(v, ViewGroup.LayoutParams((330 * dp).toInt(), (440 * dp).toInt())); d.setOnDismissListener { v.releaseSession(); s.close(); popup = null; tabs[shown]?.session?.setActive(true) }; d.show(); popup = d; return GeckoResult.fromValue(s)
    }
    private fun settingsFor(priv: Boolean, ctx: String) = GeckoSessionSettings.Builder().usePrivateMode(priv).apply { if (ctx == "facebook") contextId("facebook") }.useTrackingProtection(true).suspendMediaWhenInactive(false).build()
    private fun attach(n: Int, s: GeckoSession, ctx: String, priv: Boolean): Tab {
        val t = Tab(n, s, ctx, priv); tabs[n] = t; ublock?.let { s.webExtensionController.setActionDelegate(it, actions(n)) }; guard?.let { s.webExtensionController.setMessageDelegate(it, forms(n), "paker") }
        s.promptDelegate = Prompts(this) { mimes, many, done -> pick(mimes, many, done) }
        s.contentDelegate = object : GeckoSession.ContentDelegate {
            override fun onTitleChange(session: GeckoSession, title: String?) { tell(n, "title" to title.orEmpty()) }
            override fun onCloseRequest(session: GeckoSession) { event("closed", json("n" to n)) }
            override fun onFullScreen(session: GeckoSession, on: Boolean) { fullScreen(n, on) }
            override fun onContextMenu(session: GeckoSession, x: Int, y: Int, e: GeckoSession.ContentDelegate.ContextElement) { val img = if (e.type == GeckoSession.ContentDelegate.ContextElement.TYPE_IMAGE) e.srcUri else null; if (e.linkUri != null || img != null) event("menu", json("n" to n, "link" to e.linkUri, "img" to img)) }
            override fun onExternalResponse(session: GeckoSession, r: WebResponse) { download(r, priv); if (t.url.isEmpty()) event("closed", json("n" to n)) }
            override fun onCrash(session: GeckoSession) { gone(n) }
            override fun onKill(session: GeckoSession) { gone(n) }
        }
        s.progressDelegate = object : GeckoSession.ProgressDelegate {
            override fun onPageStart(session: GeckoSession, url: String) { t.live = false; t.from = android.os.SystemClock.elapsedRealtime(); tell(n, "loading" to true, "start" to true, "media" to false) }
            override fun onSessionStateChange(session: GeckoSession, state: GeckoSession.SessionState) { t.state = state }
            override fun onPageStop(session: GeckoSession, ok: Boolean) { tell(n, "loading" to false); Log.i(TAG, "strona gotowa: $ok ${t.url.take(120)}"); Log.i(TAG, "czas wczytania: ${android.os.SystemClock.elapsedRealtime() - t.from} ms") }
        }
        s.navigationDelegate = object : GeckoSession.NavigationDelegate {
            override fun onLocationChange(session: GeckoSession, url: String?, p: MutableList<GeckoSession.PermissionDelegate.ContentPermission>, gesture: Boolean) { t.url = if (url == "about:blank") "" else url.orEmpty(); tell(n, "url" to url.orEmpty()) }
            override fun onCanGoBack(session: GeckoSession, can: Boolean) { tell(n, "back" to can) }
            override fun onCanGoForward(session: GeckoSession, can: Boolean) { tell(n, "forward" to can) }
            override fun onLoadRequest(session: GeckoSession, q: GeckoSession.NavigationDelegate.LoadRequest): GeckoResult<AllowOrDeny>? {
                val u = Uri.parse(q.uri); val scheme = u.scheme.orEmpty().lowercase()
                if (scheme in setOf("http", "https")) { if (q.target != GeckoSession.NavigationDelegate.TARGET_WINDOW_NEW && !t.kept && fbBox && META.containsMatchIn(u.host.orEmpty()) != (ctx == "facebook")) { event("hop", json("n" to n, "url" to q.uri)); return GeckoResult.deny() }; return GeckoResult.allow() }
                if (scheme in setOf("about", "blob", "data", "moz-extension", "javascript", "view-source", "resource", "wss", "ws")) return GeckoResult.allow()
                external(q.uri, session, q.hasUserGesture); return GeckoResult.deny()
            }
            override fun onNewSession(session: GeckoSession, url: String): GeckoResult<GeckoSession>? {
                val meta = fbBox && META.containsMatchIn(Uri.parse(url).host.orEmpty()); if (ctx == "facebook" && !meta && url.startsWith("http")) { event("link", json("n" to n, "url" to url)); return null }
                val k = ids.getAndIncrement(); val x = GeckoSession(settingsFor(priv, ctx)); attach(k, x, ctx, priv).kept = meta && ctx != "facebook"; event("opened", json("parent" to n, "n" to k, "url" to url, "ctx" to ctx, "kept" to (meta && ctx != "facebook"))); return GeckoResult.fromValue(x)
            }
            override fun onLoadError(session: GeckoSession, url: String?, e: WebRequestError): GeckoResult<String>? { tell(n, "error" to json("kind" to if (e.category == WebRequestError.ERROR_CATEGORY_SECURITY) "cert" else "load", "code" to e.code.toString() + issuer(e), "url" to url.orEmpty())); return null }
        }
        s.mediaSessionDelegate = object : MediaSession.Delegate {
            override fun onPlay(session: GeckoSession, m: MediaSession) { tell(n, "media" to true) }
            override fun onPause(session: GeckoSession, m: MediaSession) { tell(n, "media" to false) }
            override fun onStop(session: GeckoSession, m: MediaSession) { tell(n, "media" to false) }
            override fun onDeactivated(session: GeckoSession, m: MediaSession) { tell(n, "media" to false) }
        }
        s.permissionDelegate = object : GeckoSession.PermissionDelegate {
            override fun onAndroidPermissionsRequest(session: GeckoSession, p: Array<out String>?, cb: GeckoSession.PermissionDelegate.Callback) { grant(p.orEmpty().toList()) { if (it) cb.grant() else cb.reject() } }
            override fun onContentPermissionRequest(session: GeckoSession, p: GeckoSession.PermissionDelegate.ContentPermission): GeckoResult<Int>? {
                val yes = GeckoSession.PermissionDelegate.ContentPermission.VALUE_ALLOW; val no = GeckoSession.PermissionDelegate.ContentPermission.VALUE_DENY
                val what = when (p.permission) { GeckoSession.PermissionDelegate.PERMISSION_GEOLOCATION -> "lokalizacja"; GeckoSession.PermissionDelegate.PERMISSION_AUTOPLAY_INAUDIBLE, GeckoSession.PermissionDelegate.PERMISSION_PERSISTENT_STORAGE, GeckoSession.PermissionDelegate.PERMISSION_MEDIA_KEY_SYSTEM_ACCESS -> return GeckoResult.fromValue(yes); else -> return GeckoResult.fromValue(no) }
                val r = GeckoResult<Int>(); ask(json("perm" to origin(p.uri), "what" to JSONArray(listOf(what)), "yes" to "Zezwól", "no" to "Blokuj", "priv" to priv)) { r.complete(if (it) yes else no) }; return r
            }
            override fun onMediaPermissionRequest(session: GeckoSession, uri: String, v: Array<out GeckoSession.PermissionDelegate.MediaSource>?, a: Array<out GeckoSession.PermissionDelegate.MediaSource>?, cb: GeckoSession.PermissionDelegate.MediaCallback) {
                val what = ArrayList<String>(); val need = ArrayList<String>(); if (!v.isNullOrEmpty()) { what.add("kamera"); need.add(Manifest.permission.CAMERA) }; if (!a.isNullOrEmpty()) { what.add("mikrofon"); need.add(Manifest.permission.RECORD_AUDIO) }
                ask(json("perm" to origin(uri), "what" to JSONArray(what), "yes" to "Zezwól", "no" to "Blokuj", "priv" to priv)) { ok -> if (!ok) cb.reject() else grant(need) { g -> if (g) t.live = true; if (g) cb.grant(v?.firstOrNull(), a?.firstOrNull()) else cb.reject() } }
            }
        }
        return t
    }
    private fun gone(n: Int) { tabs.remove(n)?.let { it.state?.let { s -> naps[n] = Nap(s, it.desktop) }; if (gecko.session === it.session) gecko.releaseSession(); try { it.session.close() } catch (e: Exception) { /* już zamknięta */ } }; if (fullTab == n) fullScreen(n, false); event("gone", json("n" to n)) }
    /** Kto wystawił odrzucony certyfikat i na jak długo: od razu widać, czy to zły zegar, filtr w sieci, czy sama strona. */
    private fun issuer(e: WebRequestError): String = try { e.certificate?.let { c -> val n = c.issuerX500Principal.name; val d = java.text.SimpleDateFormat("yyyy-MM-dd", java.util.Locale.ROOT); " · " + (Regex("(?:CN|O)=((?:\\\\.|[^,])+)").find(n)?.groupValues?.get(1) ?: n).take(80) + " · " + d.format(c.notBefore) + " – " + d.format(c.notAfter) }.orEmpty() } catch (x: Exception) { "" }
    private fun origin(u: String): String { val x = Uri.parse(u); return x.scheme + "://" + x.host + if (x.port > 0) ":" + x.port else "" }

    /** Strona prosi o inny program: pytamy i nigdy nie otwieramy wskazanego przez nią okna wprost. */
    private fun external(uri: String, s: GeckoSession, gesture: Boolean) {
        if (Regex("^(file|content|chrome|android-app|javascript):", RegexOption.IGNORE_CASE).containsMatchIn(uri)) return
        val i = try { if (uri.startsWith("intent:", true)) Intent.parseUri(uri, Intent.URI_INTENT_SCHEME) else Intent(Intent.ACTION_VIEW, Uri.parse(uri)) } catch (e: Exception) { return }
        val back = i.getStringExtra("browser_fallback_url")?.takeIf { it.startsWith("https://") || it.startsWith("http://") }; if (!gesture) { if (back != null) s.loadUri(back); return }
        val clean = Intent(Intent.ACTION_VIEW, i.data ?: return).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); i.`package`?.let { if (it != packageName) clean.setPackage(it) }
        ask(json("key" to "Strona chce otworzyć inny program: {n}", "n" to (i.`package` ?: i.data?.scheme.orEmpty()), "yes" to "Otwórz", "no" to "Anuluj")) { if (it) try { startActivity(clean) } catch (e: Exception) { if (back != null) s.loadUri(back) } }
    }

    /* ───── zgody i pliki ───── */
    private fun grant(p: List<String>, f: (Boolean) -> Unit) { val need = p.filter { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }; if (need.isEmpty()) return f(true); permission?.invoke(false); permission = f; requestPermissions(need.toTypedArray(), 7) }
    override fun onRequestPermissionsResult(q: Int, p: Array<out String>, r: IntArray) { super.onRequestPermissionsResult(q, p, r); val f = permission; permission = null; f?.invoke(r.isNotEmpty() && r.any { it == PackageManager.PERMISSION_GRANTED }) }
    private fun pick(mimes: List<String>, many: Boolean, done: (List<Uri>) -> Unit) {
        files?.invoke(emptyList()); files = done; val m = mimes.map { if (it.startsWith(".")) MimeTypeMap.getSingleton().getMimeTypeFromExtension(it.drop(1).lowercase()) ?: "*/*" else it }.filter { it.contains('/') }.distinct()
        val i = Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(m.singleOrNull() ?: "*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE, many); if (m.size > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, m.toTypedArray())
        @Suppress("DEPRECATION") try { startActivityForResult(i, 8) } catch (e: ActivityNotFoundException) { files = null; done(emptyList()) }
    }
    @Deprecated("Deprecated in Java")
    override fun onActivityResult(q: Int, r: Int, d: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(q, r, d); if (q == 11) { val u = d?.data; val job = pickJob; if (r != RESULT_OK || u == null) return finish(job, ""); Thread { finish(job, try { picture(u) } catch (e: Throwable) { Log.w(TAG, "zdjęcie: " + e.message); "-" }) }.start(); return }; if (q == 10) { val u = d?.data; val job = pickJob; if (r != RESULT_OK || u == null) return finish(job, ""); picked = u; Thread { finish(job, try { val t = contentResolver.openInputStream(u)!!.use { s -> val b = s.readNBytes2(30_000_000); String(b, Charsets.UTF_8) }; var name = "plik"; var del = false; contentResolver.query(u, null, null, null, null)?.use { c -> if (c.moveToFirst()) { c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME).let { if (it >= 0) name = c.getString(it) }; c.getColumnIndex(android.provider.DocumentsContract.Document.COLUMN_FLAGS).let { if (it >= 0) del = c.getInt(it) and android.provider.DocumentsContract.Document.FLAG_SUPPORTS_DELETE != 0 } } }; json("name" to name, "text" to t, "canDelete" to del).toString() } catch (e: Exception) { json("name" to "", "text" to "").toString() }) }.start(); return }; if (q != 8) return; val f = files ?: return; files = null; val c = d?.clipData; val l = if (r != RESULT_OK) emptyList() else if (c != null) (0 until c.itemCount).map { c.getItemAt(it).uri } else listOfNotNull(d?.data)
        Thread { // silnik czyta tylko zwykłe pliki, więc dostaje kopię
            val dir = File(cacheDir, "wysylanie/" + System.currentTimeMillis()); dir.mkdirs(); val out = l.mapNotNull { u -> try { val name = contentResolver.query(u, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } ?: "plik"; val x = File(dir, name.replace(Regex("[/\\\\\\u0000]"), "_")); contentResolver.openInputStream(u)!!.use { a -> x.outputStream().use { b -> a.copyTo(b) } }; Uri.fromFile(x) } catch (e: Exception) { null } }; main.post { f(out) }
        }.start()
    }

    /* ───── pobieranie ───── */
    private val loadsFile get() = File(filesDir, "pobrane.json")
    private fun readLoads() { File(cacheDir, "wysylanie").deleteRecursively(); try { val a = JSONArray(loadsFile.readText()); for (i in 0 until a.length()) { val o = a.getJSONObject(i); if (o.optString("state") == "progress") o.put("state", "failed"); loads[o.getString("id")] = Load(o) } } catch (e: Exception) { /* pierwszy raz */ } }
    private fun tellLoads() { val a = JSONArray(); val k = JSONArray(); synchronized(loads) { while (loads.size > 200) loads.remove(loads.keys.first()); loads.values.reversed().forEach { a.put(it.o) }; loads.values.filter { !it.o.optBoolean("priv") }.forEach { k.put(it.o) } }; val s = k.toString(); event("dl", json("list" to JSONArray(a.toString()))); Thread { try { synchronized(loadsFile.path.intern()) { loadsFile.writeText(s) } } catch (e: Exception) { /* brak miejsca */ } }.start() }
    private fun download(r: WebResponse, priv: Boolean) {
        val h = r.headers.entries.associate { it.key.lowercase() to it.value }; val body = r.body ?: return; var mime = h["content-type"]?.substringBefore(';')?.trim()?.ifEmpty { null } ?: "application/octet-stream"
        // nazwa z nagłówka albo z adresu; rozszerzenia podanego przez stronę nie zmieniamy, dopisujemy je tylko, gdy go nie ma
        val cd = h["content-disposition"].orEmpty(); val star = Regex("filename\\*\\s*=\\s*(?:UTF-8)?'[^']*'([^;]+)", RegexOption.IGNORE_CASE).find(cd)?.groupValues?.get(1)?.trim()?.let { Uri.decode(it) }; val plain = Regex("filename\\s*=\\s*(?:\"([^\"]+)\"|([^;]+))", RegexOption.IGNORE_CASE).find(cd)?.let { m -> m.groupValues[1].ifEmpty { m.groupValues[2] }.trim() }
        var raw = (star ?: plain ?: Uri.parse(r.uri).lastPathSegment.orEmpty()).substringAfterLast('/').trim().ifEmpty { "plik" }; val ext = raw.substringAfterLast('.', "").lowercase()
        if (ext.isEmpty() || ext.length > 8) raw = URLUtil.guessFileName(r.uri, cd.ifEmpty { null }, mime) else if (mime == "application/octet-stream") MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext)?.let { mime = it }
        val name = raw.replace(Regex("[\\\\/:*?\"<>|\\u0000-\\u001f\\u202a-\\u202e\\u2066-\\u2069]"), "_").takeLast(150); save(name, mime, body, h["content-length"]?.toLongOrNull() ?: 0L, Uri.parse(r.uri).host.orEmpty(), priv)
    }
    private fun save(name: String, mime: String, body: InputStream, size: Long, host: String, priv: Boolean) {
        val risky = RISKY.containsMatchIn(name); if (family && risky) { Thread { try { body.close() } catch (e: Exception) { /* zerwane */ } }.start(); event("toast", json("key" to "Wyłączone w trybie rodzinnym")); return }
        val o = json("id" to "d" + System.currentTimeMillis() + ids.getAndIncrement(), "name" to name, "state" to "progress", "got" to 0, "size" to size, "at" to System.currentTimeMillis(), "host" to host, "risky" to risky, "mime" to mime, "priv" to priv); val l = Load(o); synchronized(loads) { loads[o.getString("id")] = l }
        event("toast", json("key" to "Pobieranie: {n}", "n" to name)); tellLoads()
        Thread {
            var u: Uri? = null; var got = 0L; var last = 0L
            val copy: (java.io.OutputStream) -> Unit = { out -> body.use { b -> val buf = ByteArray(65536); while (true) { if (l.cancel) error("anulowane"); val k = b.read(buf); if (k < 0) break; out.write(buf, 0, k); got += k; if (System.currentTimeMillis() - last > 500) { last = System.currentTimeMillis(); synchronized(loads) { o.put("got", got) }; tellLoads() } } }; if (size > 0 && got < size && !name.endsWith(".gz")) error("niepełny plik") }
            try { u = PakerFolder.save(this, name, mime, copy); if (u == null && got == 0L && Build.VERSION.SDK_INT < 29) { val f = File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name); f.outputStream().use(copy); u = Uri.fromFile(f) } } catch (e: Exception) { Log.w(TAG, "pobieranie: " + e.message) }
            synchronized(loads) { o.put("got", got).put("state", if (u != null) "done" else "failed").put("uri", u?.toString().orEmpty()); if (size <= 0) o.put("size", got) }
            tellLoads(); if (u == null) event("toast", json("key" to "Przerwane", "n" to name)); Log.i(TAG, "pobrano: " + (u != null) + " " + name)
        }.start()
    }

    /** Zdjęcie na tło strony startowej, zmniejszone do 1920 punktów. */
    private fun picture(u: Uri): String {
        val b = if (Build.VERSION.SDK_INT >= 28) android.graphics.ImageDecoder.decodeBitmap(android.graphics.ImageDecoder.createSource(contentResolver, u)) { d, i, _ -> d.allocator = android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE; val k = maxOf(i.size.width, i.size.height) / 1920f; if (k > 1) d.setTargetSize(maxOf(1, (i.size.width / k).toInt()), maxOf(1, (i.size.height / k).toInt())) }
        else { val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }; contentResolver.openInputStream(u)!!.use { android.graphics.BitmapFactory.decodeStream(it, null, o) }; o.inSampleSize = 1; while (maxOf(o.outWidth, o.outHeight) / o.inSampleSize > 2600) o.inSampleSize *= 2; o.inJustDecodeBounds = false; contentResolver.openInputStream(u)!!.use { android.graphics.BitmapFactory.decodeStream(it, null, o) }!! }
        val out = java.io.ByteArrayOutputStream(); b.compress(android.graphics.Bitmap.CompressFormat.JPEG, 82, out); b.recycle(); return "data:image/jpeg;base64," + android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
    }
    private fun finish(id: Int, value: Any?) { event("done", json("id" to id, "value" to value)) }
    private fun InputStream.readNBytes2(max: Int): ByteArray { val o = java.io.ByteArrayOutputStream(); val b = ByteArray(65536); while (true) { val k = read(b); if (k < 0) break; o.write(b, 0, k); if (o.size() > max) error("za duży") }; return o.toByteArray() }

    /* ───── polecenia okna programu ───── */
    private fun crypt(pass: String, salt: ByteArray) = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pass.toCharArray(), salt, 210000, 256)).encoded
    inner class Native {
        @JavascriptInterface fun version(): String = try { packageManager.getPackageInfo(packageName, 0).versionName ?: "" } catch (e: Exception) { "" }
        /** „Aktualizuj” przy nowej wersji: Menedżer aplikacji Paker instaluje sam; bez niego program otwiera plik z wydania. */
        @JavascriptInterface fun openManager(): Boolean {
            val p = "io.github.jkusa87art.pakermenedzer"; val i = packageManager.getLaunchIntentForPackage(p) ?: packageManager.getLeanbackLaunchIntentForPackage(p) ?: return false
            runOnUiThread { try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { } }; return true
        }
        /** Tylko pliki i strona Paker: w tym oknie działa wyłącznie strona zapisana w programie. */
        @JavascriptInterface fun openUrl(url: String) {
            if (!url.startsWith("https://github.com/jkusa87-art/") && !url.startsWith("https://pakersoft.com/")) return
            runOnUiThread { try { startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(url))) } catch (e: android.content.ActivityNotFoundException) { } }
        }
        private fun ui(f: () -> Unit) { main.post { if (!isDestroyed) try { f() } catch (e: Exception) { Log.e(TAG, "polecenie", e) } } }
        private fun file(n: String) = File(filesDir, n.replace(Regex("[^a-z]"), "") + ".json")
        @JavascriptInterface fun load(n: String): String = try { file(n).readText() } catch (e: Exception) { "" }
        @JavascriptInterface fun save(n: String, s: String) { try { val t = File(filesDir, "$n.tmp"); t.writeText(s); t.renameTo(file(n)) } catch (e: Exception) { Log.w(TAG, "zapis $n") } }
        @JavascriptInterface fun info(): String = json("version" to packageManager.getPackageInfo(packageName, 0).versionName, "tv" to tv).toString()
        @JavascriptInterface fun focusPage() { ui { if (gecko.visibility == View.VISIBLE && popup == null) gecko.requestFocus() } }
        @JavascriptInterface fun focusUi() { ui { if (!web.hasFocus()) web.requestFocus() } }
        /** Klawiatura z literami w oknie programu: strzałki i OK idą do niej, a kulka czeka. */
        @JavascriptInterface fun keys(on: Boolean) { ui { typing = on; if (tv) cursor.rest = on; if (on && !web.hasFocus()) web.requestFocus() } }
        @JavascriptInterface fun started() { ui { started = true; tellLoads(); pending?.let { event("intent", json("url" to it)) }; pending = null } }
        @JavascriptInterface fun create(priv: Boolean, ctx: String): Int { val n = ids.getAndIncrement(); ui { val s = GeckoSession(settingsFor(priv, ctx)); attach(n, s, ctx, priv); s.open(runtime!!) }; return n }
        @JavascriptInterface fun memory(): String { val m = android.app.ActivityManager.MemoryInfo(); getSystemService(android.app.ActivityManager::class.java).getMemoryInfo(m); return json("low" to m.lowMemory, "total" to m.totalMem).toString() }
        /** Usypia kartę w tle; gdy trwa rozmowa albo nie ma czego zapamiętać, karta zostaje. */
        @JavascriptInterface fun sleep(n: Int) { ui { val t = tabs[n] ?: return@ui; if (n == shown || t.live) return@ui; t.session.flushSessionState(); main.postDelayed({ val s = t.state; if (tabs[n] === t && n != shown && !t.live && s != null && s.isNotEmpty()) { tabs.remove(n); if (gecko.session === t.session) gecko.releaseSession(); naps[n] = Nap(s, t.desktop); t.session.close(); Log.i(TAG, "karta uśpiona: ${t.url.take(120)}"); event("slept", json("n" to n)) } }, 1500) } }
        @JavascriptInterface fun wake(old: Int, priv: Boolean, ctx: String, url: String): Int { val n = ids.getAndIncrement(); ui { val p = naps.remove(old); val s = GeckoSession(settingsFor(priv, ctx)); val t = attach(n, s, ctx, priv)
            if (p?.desktop == true) { t.desktop = true; s.settings.userAgentMode = GeckoSessionSettings.USER_AGENT_MODE_DESKTOP; s.settings.viewportMode = GeckoSessionSettings.VIEWPORT_MODE_DESKTOP }
            s.open(runtime!!); if (p != null) { s.restoreState(p.state); Log.i(TAG, "karta obudzona") } else s.loadUri(url); place() }; return n }
        @JavascriptInterface fun kill(n: Int) { ui { naps.remove(n); val t = tabs.remove(n) ?: return@ui; if (fullTab == n) fullScreen(n, false); if (gecko.session === t.session) { gecko.releaseSession(); gecko.visibility = View.GONE }; t.session.close() } }
        @JavascriptInterface fun show(n: Int) { ui { shown = n; place() } }
        @JavascriptInterface fun open(n: Int, u: String) { ui { tabs[n]?.session?.loadUri(u) } }
        @JavascriptInterface fun act(n: Int, a: String) { ui { val t = tabs[n] ?: return@ui; val s = t.session; when (a) { "back" -> s.goBack(); "forward" -> s.goForward(); "reload" -> s.reload(); "stop" -> s.stop(); "print" -> s.printPageContent(); "sync" -> tell(n, "url" to t.url)
            "desktop", "mobile" -> { t.desktop = a == "desktop"; s.settings.userAgentMode = if (a == "desktop") GeckoSessionSettings.USER_AGENT_MODE_DESKTOP else GeckoSessionSettings.USER_AGENT_MODE_MOBILE; s.settings.viewportMode = if (a == "desktop") GeckoSessionSettings.VIEWPORT_MODE_DESKTOP else GeckoSessionSettings.VIEWPORT_MODE_MOBILE; s.reload() }
            "pdf" -> s.saveAsPdf().accept({ b -> if (b != null) save((Uri.parse(t.url).host ?: "strona") + ".pdf", "application/pdf", b, 0, Uri.parse(t.url).host.orEmpty(), t.priv) }, { Log.w(TAG, "pdf") }) } } }
        @JavascriptInterface fun find(n: Int, q: String, back: Boolean) { ui { val f = tabs[n]?.session?.finder ?: return@ui; if (q.isEmpty()) f.clear() else { f.displayFlags = GeckoSession.FINDER_DISPLAY_HIGHLIGHT_ALL; f.find(q, if (back) GeckoSession.FINDER_FIND_BACKWARDS else GeckoSession.FINDER_FIND_FORWARD).accept { r -> if (r != null) event("found", json("n" to r.current, "all" to r.total)) } } } }
        @JavascriptInterface fun over(on: Boolean) { ui { over = on; order() } }
        @JavascriptInterface fun rect(x: Double, y: Double, w: Double, h: Double) { val d = resources.displayMetrics.density; ui { box = intArrayOf(Math.round(x * d).toInt(), Math.round(y * d).toInt(), Math.round(w * d).toInt(), Math.round(h * d).toInt()); place() } }
        @JavascriptInterface fun shield(n: Int) { ui { val t = tabs[n] ?: return@ui; val a = t.action?.let { x -> defaultAction?.let { x.withDefault(it) } ?: x } ?: defaultAction ?: return@ui; a.click() } }
        @JavascriptInterface fun settings(s: String) { val o = JSONObject(s); ui { family = o.optBoolean("family"); fbBox = o.optBoolean("fbBox", true); val r = runtime!!
            r.settings.contentBlocking.setCookieBehavior(if (o.optBoolean("cookies3", true)) ContentBlocking.CookieBehavior.ACCEPT_FIRST_PARTY_AND_ISOLATE_OTHERS else ContentBlocking.CookieBehavior.ACCEPT_ALL)
            val d = DNS[o.optString("dns")]; if (d != null) { r.settings.setTrustedRecursiveResolverUri(d); r.settings.setTrustedRecursiveResolverMode(GeckoRuntimeSettings.TRR_MODE_FIRST) } else r.settings.setTrustedRecursiveResolverMode(GeckoRuntimeSettings.TRR_MODE_DISABLED)
            val on = o.optBoolean("adblock", true); ublock?.let { e -> if (e.metaData.enabled != on) (if (on) r.webExtensionController.enable(e, WebExtensionController.EnableSource.USER) else r.webExtensionController.disable(e, WebExtensionController.EnableSource.USER)).accept { x -> if (x != null) { ublock = x; x.setActionDelegate(actions(0)); tabs.values.forEach { t -> t.session.webExtensionController.setActionDelegate(x, actions(t.n)) }; tabs[shown]?.session?.reload() } } } } }
        @JavascriptInterface fun ext(s: String) { ui { port?.postMessage(JSONObject(s)) } }
        @JavascriptInterface fun answer(id: Int, s: String) { ui { asks.remove(id)?.invoke(s == "true") } }
        @JavascriptInterface fun clear() { ui { runtime!!.storageController.clearData(StorageController.ClearFlags.ALL); runtime!!.storageController.clearDataForSessionContext("facebook") } }
        @JavascriptInterface fun copy(s: String) { ui { secret = ""; getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("", s)) } }
        @JavascriptInterface fun share(u: String) { ui { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, u), null)) } }
        @JavascriptInterface fun setDefault() { ui { @Suppress("DEPRECATION") try { val m = if (Build.VERSION.SDK_INT >= 29) getSystemService(RoleManager::class.java) else null; if (Build.VERSION.SDK_INT >= 29 && m != null && m.isRoleAvailable(RoleManager.ROLE_BROWSER) && !m.isRoleHeld(RoleManager.ROLE_BROWSER)) startActivityForResult(m.createRequestRoleIntent(RoleManager.ROLE_BROWSER), 9) else startActivity(Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS)) } catch (e: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) } } }
        @JavascriptInterface fun download(a: String, id: String) { ui { val l = synchronized(loads) { loads[id] } ?: return@ui; when (a) { "cancel" -> l.cancel = true; "remove" -> { synchronized(loads) { loads.remove(id) }; tellLoads() }
            "open" -> { val u = Uri.parse(l.o.optString("uri")); if (u.scheme == "content") try { startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(u, l.o.optString("mime")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (e: Exception) { startActivity(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS)) } else startActivity(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS)) }
            "folder" -> startActivity(Intent(android.app.DownloadManager.ACTION_VIEW_DOWNLOADS)) } } }
        @JavascriptInterface fun image(n: Int, u: String) { ui { tabs[n]?.let { t -> org.mozilla.geckoview.GeckoWebExecutor(runtime!!).fetch(org.mozilla.geckoview.WebRequest.Builder(u).referrer(t.url).build()).accept({ r -> if (r != null) download(r, t.priv) }, { event("toast", json("key" to "Przerwane")) }) } } }
        /* hasła */
        @JavascriptInterface fun pwExists() = vault.exists()
        @JavascriptInterface fun pwOpen(id: Int, pass: String) { Thread { finish(id, vault.open(pass)) }.start() }
        @JavascriptInterface fun pwCreate(id: Int, pass: String) { Thread { vault.create(pass); finish(id, true) }.start() }
        @JavascriptInterface fun pwSave(s: String) { try { vault.save(s) } catch (e: Exception) { Log.e(TAG, "zapis haseł", e) } }
        @JavascriptInterface fun pwLock() { vault.lock() }
        @JavascriptInterface fun bioReady() = vault.bioReady()
        @JavascriptInterface fun bioOff() { vault.bioOff() }
        @JavascriptInterface fun bioSet(id: Int, title: String, cancel: String) { ui { vault.bioSet(title, cancel) { finish(id, it) } } }
        @JavascriptInterface fun bioOpen(id: Int, title: String, cancel: String) { ui { vault.bioOpen(title, cancel) { finish(id, it) } } }
        @JavascriptInterface fun sha1(s: String): String = MessageDigest.getInstance("SHA-1").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }
        @JavascriptInterface fun leaks(id: Int, p: String) { if (!Regex("[0-9A-F]{5}").matches(p)) return finish(id, ""); Thread { finish(id, try { val c = java.net.URL("https://api.pwnedpasswords.com/range/$p").openConnection() as java.net.HttpURLConnection; c.connectTimeout = 15000; c.readTimeout = 20000; c.setRequestProperty("Add-Padding", "true"); if (c.responseCode != 200) "" else c.inputStream.use { String(it.readBytes()) } } catch (e: Exception) { "" }) }.start() }
        @JavascriptInterface fun fill(f: Int, s: String) { ui { frames[f]?.port?.postMessage(JSONObject(s)) } }
        @JavascriptInterface fun secure(on: Boolean) { ui { val x = android.view.WindowManager.LayoutParams.FLAG_SECURE; if (on) window.addFlags(x) else window.clearFlags(x) } }
        @JavascriptInterface fun copySecret(s: String) { ui { val m = getSystemService(ClipboardManager::class.java); val c = ClipData.newPlainText("", s); if (Build.VERSION.SDK_INT >= 24) c.description.extras = android.os.PersistableBundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) }; m.setPrimaryClip(c); secret = s; main.postDelayed({ if (secret == s) { secret = ""; if (Build.VERSION.SDK_INT >= 28) m.clearPrimaryClip() else m.setPrimaryClip(ClipData.newPlainText("", "")) } }, 30000) } }
        @JavascriptInterface fun pickText(id: Int) { ui { pickJob = id; @Suppress("DEPRECATION") try { startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("text/*", "application/json", "application/vnd.ms-excel", "application/octet-stream")), 10) } catch (e: Exception) { finish(id, "") } } }
        @JavascriptInterface fun pickImage(id: Int) { ui { pickJob = id; @Suppress("DEPRECATION") try { startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), 11) } catch (e: Exception) { finish(id, "") } } }
        @JavascriptInterface fun deletePicked() { ui { picked?.let { try { android.provider.DocumentsContract.deleteDocument(contentResolver, it) } catch (e: Exception) { Log.w(TAG, "usuwanie pliku") } }; picked = null } }
        @JavascriptInterface fun saveText(name: String, mime: String, s: String) { save(name, mime, s.toByteArray().inputStream(), 0, "", true) }
        @JavascriptInterface fun leave() { ui { moveTaskToBack(true) } }
        @JavascriptInterface fun seal(pass: String): String { val s = ByteArray(16).also { SecureRandom().nextBytes(it) }; return json("salt" to Base64.encodeToString(s, Base64.NO_WRAP), "hash" to Base64.encodeToString(crypt(pass, s), Base64.NO_WRAP)).toString() }
        @JavascriptInterface fun opens(j: String, pass: String): Boolean = try { val o = JSONObject(j); MessageDigest.isEqual(Base64.decode(o.getString("hash"), 0), crypt(pass, Base64.decode(o.getString("salt"), 0))) } catch (e: Exception) { false }
    }
}
