package com.ludoclassic.main

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

/**
 * Phone 1 — Main LUDO CLASSIC Android Activity.
 * Serves the compiled LUDO CLASSIC web bundle offline from app assets and exposes
 * AndroidHostBridge to host a genuine local WebSocket server on port 8765.
 */
class MainActivity : AppCompatActivity() {

    companion object {
        private const val LOCAL_WS_PORT = 8765
    }

    private lateinit var webView: WebView
    private var wsServer: LocalDiceWebSocketServer? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }
            }

            addJavascriptInterface(AndroidHostBridge(), "AndroidHostBridge")
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
    }

    override fun onDestroy() {
        stopLocalServerInternal()
        webView.destroy()
        super.onDestroy()
    }

    private fun stopLocalServerInternal() {
        val server = wsServer
        wsServer = null
        try {
            server?.stop(500)
        } catch (_: Exception) {
            // Ignore shutdown interruption
        }
    }

    private fun dispatchStatusToWeb(status: String, detail: String) {
        val quotedStatus = JSONObject.quote(status)
        val quotedDetail = JSONObject.quote(detail)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__ludoNativeHost && window.__ludoNativeHost.onStatusChange($quotedStatus, $quotedDetail);",
                null
            )
        }
    }

    private fun dispatchDiceCommandToWeb(rawJson: String) {
        val quotedJson = JSONObject.quote(rawJson)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__ludoNativeHost && window.__ludoNativeHost.onDiceCommand($quotedJson);",
                null
            )
        }
    }

    inner class AndroidHostBridge {

        @JavascriptInterface
        fun startLocalServer(pairingCode: String, token: String): String {
            val existing = wsServer
            if (existing != null) {
                existing.updateCredentials(pairingCode, token)
            } else {
                val server = LocalDiceWebSocketServer(
                    port = LOCAL_WS_PORT,
                    pairingCode = pairingCode,
                    sessionToken = token,
                    listener = object : LocalDiceWebSocketServer.Listener {
                        override fun onControllerStatus(status: String, detail: String) {
                            dispatchStatusToWeb(status, detail)
                        }

                        override fun onDiceCommand(rawJson: String) {
                            dispatchDiceCommandToWeb(rawJson)
                        }
                    }
                )
                server.start()
                wsServer = server
            }
            return getLocalWsUrl()
        }

        @JavascriptInterface
        fun stopLocalServer() {
            stopLocalServerInternal()
        }

        @JavascriptInterface
        fun disconnectController() {
            wsServer?.disconnectPairedController("Disconnected from Phone 1")
        }

        @JavascriptInterface
        fun sendToController(jsonPayload: String) {
            wsServer?.sendToController(jsonPayload)
        }

        @JavascriptInterface
        fun getLocalWsUrl(): String {
            val localIp = NetworkUtils.getLocalIpv4Address() ?: "192.168.43.1"
            return "ws://$localIp:$LOCAL_WS_PORT"
        }
    }
}
