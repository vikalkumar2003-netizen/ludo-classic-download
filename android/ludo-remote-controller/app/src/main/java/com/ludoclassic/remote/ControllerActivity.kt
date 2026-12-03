package com.ludoclassic.remote

import android.annotation.SuppressLint
import android.os.Bundle
import android.os.SystemClock
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Phone 2 — LUDO CLASSIC Remote Dice Controller Activity.
 *
 * Physical Volume Up Handling:
 * - Intercepts KeyEvent.KEYCODE_VOLUME_UP ONLY while this Activity is in the foreground
 *   AND paired/connected to Phone 1 (volumeInterceptEnabled == true).
 * - Immediately dispatches window.__ludoNativeController.onVolumeUpPressed() so the
 *   controller cycles 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 1 and transmits instantly.
 * - Restores normal Android system volume controls automatically on disconnect,
 *   backgrounding (onPause/onStop), or whenever the controller is inactive.
 */
class ControllerActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var remoteClient: RemoteDiceClient

    private val volumeInterceptEnabled = AtomicBoolean(false)
    @Volatile
    private var isActivityForeground = false
    private var lastVolumeUpElapsedMs = 0L

    private val qrScanLauncher = registerForActivityResult(ScanContract()) { result ->
        val raw = result.contents ?: return@registerForActivityResult
        val quoted = JSONObject.quote(raw)
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__ludoNativeController && window.__ludoNativeController.onQrScanned($quoted);",
                null
            )
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        remoteClient = RemoteDiceClient(object : RemoteDiceClient.Listener {
            override fun onStatusChange(status: String, detail: String) {
                if (status != "connected") {
                    volumeInterceptEnabled.set(false)
                }
                val qStatus = JSONObject.quote(status)
                val qDetail = JSONObject.quote(detail)
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__ludoNativeController && window.__ludoNativeController.onStatusChange($qStatus, $qDetail);",
                        null
                    )
                }
            }

            override fun onMessage(rawJson: String) {
                val qMsg = JSONObject.quote(rawJson)
                runOnUiThread {
                    webView.evaluateJavascript(
                        "window.__ludoNativeController && window.__ludoNativeController.onMessage($qMsg);",
                        null
                    )
                }
            }
        })

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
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

            addJavascriptInterface(AndroidControllerBridge(), "AndroidControllerBridge")
        }

        setContentView(webView)
        // Boot straight into Phone 2's dedicated Remote Controller screen
        webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html?mode=controller")
    }

    override fun onResume() {
        super.onResume()
        isActivityForeground = true
    }

    override fun onPause() {
        isActivityForeground = false
        super.onPause()
    }

    override fun onStop() {
        isActivityForeground = false
        super.onStop()
    }

    override fun onDestroy() {
        volumeInterceptEnabled.set(false)
        remoteClient.shutdown()
        webView.destroy()
        super.onDestroy()
    }

    /**
     * Native Android physical Volume Up interception.
     * Strictly active ONLY while connected and in foreground; otherwise delegates to
     * super.dispatchKeyEvent(event) so normal Android media/ring volume works unchanged.
     */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (
            event.keyCode == KeyEvent.KEYCODE_VOLUME_UP &&
            isActivityForeground &&
            volumeInterceptEnabled.get()
        ) {
            if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
                val now = SystemClock.elapsedRealtime()
                if (now - lastVolumeUpElapsedMs >= 110L) {
                    lastVolumeUpElapsedMs = now
                    runOnUiThread {
                        webView.evaluateJavascript(
                            "window.__ludoNativeController && window.__ludoNativeController.onVolumeUpPressed();",
                            null
                        )
                    }
                }
            }
            // Consume both ACTION_DOWN and ACTION_UP so Android does not show the volume slider
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    inner class AndroidControllerBridge {

        @JavascriptInterface
        fun connect(wsUrl: String, pairingCode: String, token: String) {
            remoteClient.connect(wsUrl, pairingCode, token)
        }

        @JavascriptInterface
        fun disconnect() {
            volumeInterceptEnabled.set(false)
            remoteClient.disconnect()
        }

        @JavascriptInterface
        fun sendCommand(jsonPayload: String) {
            remoteClient.send(jsonPayload)
        }

        @JavascriptInterface
        fun setVolumeInterceptEnabled(enabled: Boolean) {
            volumeInterceptEnabled.set(enabled)
        }

        @JavascriptInterface
        fun openQrScanner() {
            runOnUiThread {
                val options = ScanOptions().apply {
                    setDesiredBarcodeFormats(ScanOptions.QR_CODE)
                    setPrompt("Scan LUDO CLASSIC Pairing QR on Phone 1")
                    setBeepEnabled(false)
                    setOrientationLocked(true)
                }
                qrScanLauncher.launch(options)
            }
        }
    }
}
