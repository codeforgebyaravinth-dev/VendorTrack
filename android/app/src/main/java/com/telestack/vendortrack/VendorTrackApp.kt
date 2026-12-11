package com.telestack.vendortrack

import android.app.Application
import com.telestack.vendortrack.sync.SyncManager

class VendorTrackApp : Application() {
    override fun onCreate() {
        super.onCreate()
        SyncManager(this).scheduleBackgroundSync()
    }
}
