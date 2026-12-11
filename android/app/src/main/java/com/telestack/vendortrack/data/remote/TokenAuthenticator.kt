package com.telestack.vendortrack.data.remote

import com.google.gson.Gson
import okhttp3.Authenticator
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.Route

class TokenAuthenticator(
    private val sessionStore: SessionStore
) : Authenticator {
    private val gson = Gson()
    private val plainClient = OkHttpClient()

    override fun authenticate(route: Route?, response: Response): Request? {
        if (responseCount(response) >= 2) return null
        if (response.request.url.encodedPath.contains("/auth/refresh")) return null

        synchronized(this) {
            val currentToken = sessionStore.accessToken
            val reqToken = response.request.header("Authorization")?.removePrefix("Bearer ")
            if (currentToken != null && currentToken != reqToken) {
                return response.request.newBuilder()
                    .header("Authorization", "Bearer $currentToken")
                    .build()
            }

            val refreshToken = sessionStore.refreshToken ?: return null
            val url = sessionStore.serverUrl.trimEnd('/') + "/api/v1/auth/refresh"
            val bodyJson = gson.toJson(RefreshRequest(refreshToken))
            val refreshReq = Request.Builder()
                .url(url)
                .post(bodyJson.toMediaType().let { bodyJson.toRequestBody(it) })
                .build()

            val res = runCatching { plainClient.newCall(refreshReq).execute() }.getOrNull()
                ?: return null

            if (!res.isSuccessful) {
                res.close()
                if (res.code == 401) {
                    sessionStore.clearAuth()
                }
                return null
            }

            val parsed = res.body?.string()?.let {
                runCatching { gson.fromJson(it, AuthResponse::class.java) }.getOrNull()
            }
            res.close()
            if (parsed == null) return null

            sessionStore.accessToken = parsed.accessToken
            sessionStore.refreshToken = parsed.refreshToken
            sessionStore.centrifugoToken = parsed.centrifugoToken
            sessionStore.currentUser = parsed.user

            return response.request.newBuilder()
                .header("Authorization", "Bearer ${parsed.accessToken}")
                .build()
        }
    }

    private fun responseCount(response: Response): Int {
        var result = 1
        var prior = response.priorResponse
        while (prior != null) {
            result++
            prior = prior.priorResponse
        }
        return result
    }
}
