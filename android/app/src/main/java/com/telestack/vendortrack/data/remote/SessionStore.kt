package com.telestack.vendortrack.data.remote

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.google.gson.Gson

class SessionStore(context: Context) {
    private val gson = Gson()
    private val prefs: SharedPreferences = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "vendortrack_secure_prefs",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (_: Exception) {
        context.getSharedPreferences("vendortrack_prefs", Context.MODE_PRIVATE)
    }

    var isDemoMode: Boolean
        get() = prefs.getBoolean("is_demo_mode", false)
        set(value) = prefs.edit().putBoolean("is_demo_mode", value).apply()

    var serverUrl: String
        get() = prefs.getString("server_url", "http://10.0.2.2:3001") ?: "http://10.0.2.2:3001"
        set(value) = prefs.edit().putString("server_url", value.trimEnd('/')).apply()

    var accessToken: String?
        get() = prefs.getString("access_token", null)
        set(value) = prefs.edit().putString("access_token", value).apply()

    var refreshToken: String?
        get() = prefs.getString("refresh_token", null)
        set(value) = prefs.edit().putString("refresh_token", value).apply()

    var centrifugoToken: String?
        get() = prefs.getString("centrifugo_token", null)
        set(value) = prefs.edit().putString("centrifugo_token", value).apply()

    var lastSyncAt: String?
        get() = prefs.getString("last_sync_at", null)
        set(value) = prefs.edit().putString("last_sync_at", value).apply()

    var currentUser: UserDto?
        get() {
            val raw = prefs.getString("current_user", null) ?: return null
            return runCatching { gson.fromJson(raw, UserDto::class.java) }.getOrNull()
        }
        set(value) {
            prefs.edit().putString("current_user", value?.let { gson.toJson(it) }).apply()
        }

    fun clearAuth() {
        prefs.edit()
            .remove("is_demo_mode")
            .remove("access_token")
            .remove("refresh_token")
            .remove("centrifugo_token")
            .remove("current_user")
            .remove("last_sync_at")
            .apply()
    }
}
