package com.giosepeluiz.marmorista

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream

/** Mostra o jogo, que vem todo dentro do APK, num WebView em ecrã inteiro. */
class MainActivity : Activity() {
  private lateinit var web: WebView
  private val origem = "https://jogo.localhost/"
  private val tipos = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "png" to "image/png", "jpg" to "image/jpeg", "woff2" to "font/woff2", "webmanifest" to "application/manifest+json", "txt" to "text/plain")

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(b: Bundle?) {
    super.onCreate(b)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    web = WebView(this)
    web.setBackgroundColor(0xFF15131D.toInt())
    web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; mediaPlaybackRequiresUserGesture = false; allowFileAccess = false; allowContentAccess = false; setSupportZoom(false); textZoom = 100 }
    web.webViewClient = object : WebViewClient() {
      // serve os ficheiros do APK num endereço seguro; tudo o resto é recusado
      override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse {
        val u = r.url.toString()
        if (u.startsWith(origem)) try {
          val p = r.url.path!!.trimStart('/').ifEmpty { "index.html" }
          val tipo = tipos[p.substringAfterLast('.')] ?: "application/octet-stream"
          return WebResourceResponse(tipo, if (tipo.startsWith("text")) "utf-8" else null, assets.open(p))
        } catch (_: Exception) { }
        return WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
      }
      override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) = !r.url.toString().startsWith(origem)
    }
    setContentView(web)
    if (b == null) web.loadUrl(origem) else web.restoreState(b)
  }

  override fun onSaveInstanceState(o: Bundle) { super.onSaveInstanceState(o); web.saveState(o) }
  override fun onPause() { web.evaluateJavascript("window.__app && __app.pause()", null); web.onPause(); super.onPause() }
  override fun onResume() { super.onResume(); web.onResume() }
  override fun onDestroy() { web.destroy(); super.onDestroy() }

  /** O botão Voltar faz o mesmo que Esc no teclado: pausa a partida ou recua no menu. */
  @Deprecated("Deprecated in Java")
  override fun onBackPressed() { web.evaluateJavascript("(()=>{const m=['splash','menu'].includes(__app.ui.screen);if(!m)for(const t of ['keydown','keyup'])dispatchEvent(new KeyboardEvent(t,{code:'Escape',key:'Escape'}));return m})()") { if (it != "false") finish() } }

  override fun onWindowFocusChanged(f: Boolean) {
    super.onWindowFocusChanged(f); if (!f) return
    if (Build.VERSION.SDK_INT >= 30) window.insetsController?.apply { hide(WindowInsets.Type.systemBars()); systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE }
    else @Suppress("DEPRECATION") { window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE }
  }
}
