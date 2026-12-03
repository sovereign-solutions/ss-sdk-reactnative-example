package com.sstrackingdemo

import androidx.work.WorkManager
import com.transistorsoft.locationmanager.kotlin.BGGeo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

/** Finish local shutdown before allowing sign-out. Never delete pending locations. */
object TrackingShutdown {
    const val WORK_NAME = "ss_periodic_tracking_work"

    suspend fun complete(bgGeo: BGGeo, workManager: WorkManager) {
        // Use the service's own stop API so it also removes its foreground notification.
        bgGeo.stopSchedule()
        bgGeo.config.edit { app.heartbeatInterval = 0.0 }
        bgGeo.stop()
        withContext(Dispatchers.IO) {
            workManager.cancelUniqueWork(WORK_NAME).result.get(10, TimeUnit.SECONDS)
            val remaining = workManager.getWorkInfosForUniqueWork(WORK_NAME).get(10, TimeUnit.SECONDS)
            check(remaining.all { it.state.isFinished }) { "Background tracking work is still active" }
        }
        check(!bgGeo.state.enabled && !bgGeo.state.schedulerEnabled) {
            "Location tracking or its schedule is still active"
        }
    }
}
