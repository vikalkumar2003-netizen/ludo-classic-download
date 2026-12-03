package com.ludoclassic.remote

import android.os.Handler
import android.os.Looper
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Local Wi-Fi / Mobile Hotspot WebSocket client for Phone 2 (Remote Controller).
 * Connects directly to Phone 1's LocalDiceWebSocketServer (ws://<phone1-ip>:8765)
 * with authenticated pairing, heartbeats, and automatic reconnect.
 */
class RemoteDiceClient(
    private val listener: Listener
) {
    interface Listener {
        fun onStatusChange(status: String, detail: String)
        fun onMessage(rawJson: String)
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val httpClient = OkHttpClient.Builder()
        .pingInterval(15, TimeUnit.SECONDS)
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    @Volatile
    private var socket: WebSocket? = null
    @Volatile
    private var manualDisconnect = true

    private var targetWsUrl: String = ""
    private var pairingCode: String = ""
    private var sessionToken: String = ""
    private var reconnectRunnable: Runnable? = null

    fun connect(wsUrl: String, code: String, token: String) {
        disconnectInternal(notifyPeer = false)
        manualDisconnect = false
        targetWsUrl = wsUrl.trim()
        pairingCode = code.trim().uppercase()
        sessionToken = token.trim()

        if (!targetWsUrl.startsWith("ws://") && !targetWsUrl.startsWith("wss://")) {
            listener.onStatusChange("pairing-failed", "Host address must start with ws:// or wss://")
            return
        }

        openSocket()
    }

    private fun openSocket() {
        if (manualDisconnect) return
        cancelReconnect()

        listener.onStatusChange("waiting", "Connecting to $targetWsUrl")
        val request = Request.Builder().url(targetWsUrl).build()

        socket = httpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (manualDisconnect) {
                    webSocket.close(1000, "Cancelled")
                    return
                }
                val pairPayload = JSONObject()
                    .put("type", "controller_pair")
                    .put("pairingCode", pairingCode)
                    .put("token", sessionToken)
                webSocket.send(pairPayload.toString())
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                listener.onMessage(text)
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (socket === webSocket) {
                    socket = null
                }
                scheduleReconnectIfNeeded("Connection closed")
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (socket === webSocket) {
                    socket = null
                }
                scheduleReconnectIfNeeded("Connection interrupted — retrying...")
            }
        })
    }

    private fun scheduleReconnectIfNeeded(reason: String) {
        if (manualDisconnect) return
        listener.onStatusChange("reconnecting", reason)
        cancelReconnect()
        val task = Runnable { openSocket() }
        reconnectRunnable = task
        mainHandler.postDelayed(task, 2000L)
    }

    private fun cancelReconnect() {
        reconnectRunnable?.let { mainHandler.removeCallbacks(it) }
        reconnectRunnable = null
    }

    fun send(rawJson: String): Boolean {
        val ws = socket ?: return false
        return ws.send(rawJson)
    }

    fun disconnect() {
        disconnectInternal(notifyPeer = true)
    }

    private fun disconnectInternal(notifyPeer: Boolean) {
        manualDisconnect = true
        cancelReconnect()
        val ws = socket
        socket = null
        if (ws != null) {
            if (notifyPeer) {
                ws.send(JSONObject().put("type", "disconnect_controller").toString())
            }
            ws.close(1000, "User disconnected")
        }
        if (notifyPeer) {
            listener.onStatusChange("disconnected", "Disconnected cleanly")
        }
    }

    fun shutdown() {
        disconnectInternal(notifyPeer = false)
        httpClient.dispatcher.executorService.shutdown()
    }
}
