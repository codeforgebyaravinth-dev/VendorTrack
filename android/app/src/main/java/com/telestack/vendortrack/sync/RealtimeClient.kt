package com.telestack.vendortrack.sync

import com.google.gson.Gson
import com.google.gson.JsonObject
import com.telestack.vendortrack.data.remote.SessionStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import java.net.URI
import java.util.concurrent.TimeUnit

class RealtimeClient(
    private val sessionStore: SessionStore,
    private val scope: CoroutineScope,
    private val onRemoteUpdate: () -> Unit
) {
    private val gson = Gson()
    private val client = OkHttpClient.Builder()
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .pingInterval(25, TimeUnit.SECONDS)
        .build()

    val isConnected = MutableStateFlow(false)
    private var webSocket: WebSocket? = null
    private var reconnectJob: Job? = null
    private var shouldRun = false

    fun start() {
        shouldRun = true
        connectNow()
    }

    fun stop() {
        shouldRun = false
        reconnectJob?.cancel()
        webSocket?.close(1000, "logout")
        webSocket = null
        isConnected.value = false
    }

    private fun buildCentrifugoWsUrl(): String? {
        val raw = sessionStore.serverUrl.trim()
        if (raw.isEmpty()) return null
        return runCatching {
            val uri = URI(raw)
            val wsScheme = if (uri.scheme == "https") "wss" else "ws"
            val host = uri.host ?: return null
            if (uri.scheme == "https") {
                val portPart = if (uri.port != -1 && uri.port != 443) ":${uri.port}" else ""
                "$wsScheme://$host$portPart/connection/websocket"
            } else {
                val port = if (uri.port == 3001 || uri.port == -1) 8000 else uri.port
                "$wsScheme://$host:$port/connection/websocket"
            }
        }.getOrNull()
    }

    private fun connectNow() {
        val token = sessionStore.centrifugoToken ?: return
        val wsUrl = buildCentrifugoWsUrl() ?: return
        webSocket?.cancel()

        val req = Request.Builder().url(wsUrl).build()
        webSocket = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(ws: WebSocket, response: Response) {
                val connectCmd = """{"connect":{"token":"$token"},"id":1}"""
                ws.send(connectCmd)
            }

            override fun onMessage(ws: WebSocket, text: String) {
                // Centrifugo can batch NDJSON frames separated by \n
                text.lineSequence().filter { it.isNotBlank() }.forEach { line ->
                    handleFrame(ws, line)
                }
            }

            override fun onClosed(ws: WebSocket, code: Int, reason: String) {
                isConnected.value = false
                scheduleReconnect()
            }

            override fun onFailure(ws: WebSocket, t: Throwable, response: Response?) {
                isConnected.value = false
                scheduleReconnect()
            }
        })
    }

    private fun handleFrame(ws: WebSocket, raw: String) {
        if (raw.trim() == "{}") {
            // Centrifugo server-to-client ping -> respond with pong
            ws.send("{}")
            return
        }
        val obj = runCatching { gson.fromJson(raw, JsonObject::class.java) }.getOrNull() ?: return
        if (obj.has("connect")) {
            isConnected.value = true
            ws.send("""{"subscribe":{"channel":"company:updates"},"id":2}""")
        } else if (obj.has("push")) {
            onRemoteUpdate()
        }
    }

    private fun scheduleReconnect() {
        if (!shouldRun) return
        reconnectJob?.cancel()
        reconnectJob = scope.launch(Dispatchers.IO) {
            delay(5000)
            if (shouldRun && sessionStore.centrifugoToken != null) {
                connectNow()
            }
        }
    }
}
