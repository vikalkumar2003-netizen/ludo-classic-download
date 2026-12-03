package com.ludoclassic.main

import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import org.json.JSONObject
import java.net.InetSocketAddress
import java.security.MessageDigest
import java.util.Collections
import java.util.LinkedHashSet

/**
 * Embedded local WebSocket server hosted directly on Phone 1 over Wi-Fi or Mobile Hotspot.
 * Requires zero internet access and enforces temporary token authentication + duplicate command filtering.
 */
class LocalDiceWebSocketServer(
    port: Int,
    @Volatile private var pairingCode: String,
    @Volatile private var sessionToken: String,
    private val listener: Listener
) : WebSocketServer(InetSocketAddress("0.0.0.0", port)) {

    interface Listener {
        fun onControllerStatus(status: String, detail: String)
        fun onDiceCommand(rawJson: String)
    }

    @Volatile
    private var pairedController: WebSocket? = null
    private val seenCommandIds: MutableSet<String> =
        Collections.synchronizedSet(LinkedHashSet())

    init {
        isReuseAddr = true
        connectionLostTimeout = 20
    }

    fun updateCredentials(newCode: String, newToken: String) {
        disconnectPairedController("Pairing credentials rotated")
        pairingCode = newCode.trim().uppercase()
        sessionToken = newToken.trim()
        seenCommandIds.clear()
        listener.onControllerStatus("waiting", "Ready for Phone 2 to pair")
    }

    fun disconnectPairedController(reason: String = "Disconnected by main game") {
        val ctrl = pairedController
        pairedController = null
        if (ctrl != null && ctrl.isOpen) {
            val payload = JSONObject()
                .put("type", "peer_disconnected")
                .put("reason", reason)
            ctrl.send(payload.toString())
            ctrl.close(1000, reason)
        }
        listener.onControllerStatus("disconnected", reason)
    }

    fun sendToController(rawJson: String) {
        val ctrl = pairedController
        if (ctrl != null && ctrl.isOpen) {
            ctrl.send(rawJson)
        }
    }

    override fun onStart() {
        listener.onControllerStatus("waiting", "Local WebSocket listening on port $port")
    }

    override fun onOpen(conn: WebSocket, handshake: ClientHandshake) {
        // Wait for explicit controller_pair handshake with code + temporary token
    }

    override fun onMessage(conn: WebSocket, message: String) {
        val json = try {
            JSONObject(message)
        } catch (_: Exception) {
            conn.send(JSONObject().put("type", "error").put("reason", "Invalid JSON").toString())
            return
        }

        when (json.optString("type")) {
            "ping" -> {
                conn.send(JSONObject().put("type", "pong").put("ts", System.currentTimeMillis()).toString())
            }

            "controller_pair" -> {
                val code = json.optString("pairingCode").trim().uppercase()
                val token = json.optString("token").trim()

                val codeMatches = constantTimeEquals(code, pairingCode)
                val tokenMatches = constantTimeEquals(token, sessionToken)

                if (!codeMatches || !tokenMatches) {
                    conn.send(
                        JSONObject()
                            .put("type", "pairing_failed")
                            .put("reason", "Invalid pairing code or session token")
                            .toString()
                    )
                    listener.onControllerStatus("pairing-failed", "Rejected unauthorized pairing attempt")
                    return
                }

                // Replace any stale controller socket cleanly
                pairedController?.let { existing ->
                    if (existing !== conn && existing.isOpen) {
                        existing.send(
                            JSONObject()
                                .put("type", "peer_disconnected")
                                .put("reason", "Replaced by new controller connection")
                                .toString()
                        )
                        existing.close(1000, "Replaced")
                    }
                }

                pairedController = conn
                conn.send(
                    JSONObject()
                        .put("type", "paired")
                        .put("pairingCode", pairingCode)
                        .put("status", "connected")
                        .toString()
                )
                listener.onControllerStatus("connected", "Phone 2 paired on local network")
            }

            "pending_dice_select", "dice_command" -> {
                val commandId = json.optString("commandId")
                val token = json.optString("token")
                val color = json.optString("color")
                val value = json.optInt("value", -1)

                if (conn !== pairedController || !constantTimeEquals(token, sessionToken)) {
                    sendRejectAck(conn, commandId, color, value, "Unauthorized controller")
                    return
                }

                if (commandId.length < 4 || !recordCommandIdIfNew(commandId)) {
                    sendRejectAck(conn, commandId, color, value, "Duplicate selection ignored")
                    return
                }

                if (value !in 1..6 || color !in setOf("red", "green", "yellow", "blue")) {
                    sendRejectAck(conn, commandId, color, value, "Invalid dice selection")
                    return
                }

                json.put("type", "pending_dice_select")
                listener.onDiceCommand(json.toString())
            }

            "god_mode_set" -> {
                val token = json.optString("token")
                if (conn !== pairedController || !constantTimeEquals(token, sessionToken)) {
                    return
                }
                val isNullColor = json.isNull("color")
                val color = if (isNullColor) null else json.optString("color")
                if (color != null && color !in setOf("red", "green", "yellow", "blue")) {
                    return
                }
                listener.onDiceCommand(json.toString())
            }

            "sync_request" -> {
                val token = json.optString("token")
                if (conn !== pairedController || !constantTimeEquals(token, sessionToken)) {
                    return
                }
                listener.onDiceCommand(json.toString())
            }

            "disconnect_controller" -> {
                if (conn === pairedController) {
                    pairedController = null
                    conn.send(
                        JSONObject()
                            .put("type", "peer_disconnected")
                            .put("reason", "Disconnected cleanly")
                            .toString()
                    )
                    listener.onControllerStatus("disconnected", "Controller disconnected")
                }
            }
        }
    }

    override fun onClose(conn: WebSocket, code: Int, reason: String, remote: Boolean) {
        if (conn === pairedController) {
            pairedController = null
            listener.onControllerStatus("disconnected", "Controller connection closed")
        }
    }

    override fun onError(conn: WebSocket?, ex: Exception) {
        if (conn != null && conn === pairedController) {
            pairedController = null
            listener.onControllerStatus("disconnected", "Local socket error — fallback dice ready")
        }
    }

    private fun recordCommandIdIfNew(commandId: String): Boolean {
        synchronized(seenCommandIds) {
            if (seenCommandIds.contains(commandId)) return false
            if (seenCommandIds.size > 500) {
                val iterator = seenCommandIds.iterator()
                if (iterator.hasNext()) {
                    iterator.next()
                    iterator.remove()
                }
            }
            seenCommandIds.add(commandId)
            return true
        }
    }

    private fun sendRejectAck(
        conn: WebSocket,
        commandId: String,
        color: String,
        value: Int,
        reason: String
    ) {
        val ack = JSONObject()
            .put("type", "command_ack")
            .put("commandId", commandId)
            .put("accepted", false)
            .put("color", color)
            .put("value", value)
            .put("reason", reason)
        conn.send(ack.toString())
    }

    private fun constantTimeEquals(a: String, b: String): Boolean {
        if (a.isEmpty() || b.isEmpty()) return false
        return MessageDigest.isEqual(a.toByteArray(Charsets.UTF_8), b.toByteArray(Charsets.UTF_8))
    }
}
