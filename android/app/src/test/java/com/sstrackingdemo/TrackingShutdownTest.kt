package com.sstrackingdemo

import android.app.Application
import android.content.Context
import androidx.work.*
import androidx.work.testing.SynchronousExecutor
import androidx.work.testing.WorkManagerTestInitHelper
import com.ss.tslocationmanager.TrackingDataWorker
import com.transistorsoft.locationmanager.kotlin.BGGeo
import com.transistorsoft.locationmanager.kotlin.State
import com.transistorsoft.locationmanager.kotlin.config.Config
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.mockito.Mockito.*
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.util.concurrent.TimeUnit

@RunWith(RobolectricTestRunner::class)
@org.robolectric.annotation.Config(manifest = org.robolectric.annotation.Config.NONE,
    sdk = [28], application = Application::class)
class TrackingShutdownTest {
    private lateinit var manager: WorkManager
    private lateinit var bgGeo: BGGeo
    private lateinit var state: State

    @Before fun setup() {
        val context = RuntimeEnvironment.getApplication()
        val configuration = Configuration.Builder().setExecutor(SynchronousExecutor())
            .setWorkerFactory(object : WorkerFactory() {
                override fun createWorker(appContext: Context, workerClassName: String,
                    workerParameters: WorkerParameters): ListenableWorker =
                    object : Worker(appContext, workerParameters) {
                        override fun doWork() = Result.success()
                    }
            }).build()
        WorkManagerTestInitHelper.initializeTestWorkManager(context, configuration)
        manager = WorkManager.getInstance(context)
        bgGeo = mock(BGGeo::class.java)
        state = mock(State::class.java)
        `when`(bgGeo.state).thenReturn(state)
        `when`(bgGeo.config).thenReturn(mock(Config::class.java))
    }

    @After fun cleanup() {
        manager.cancelAllWork().result.get(10, TimeUnit.SECONDS)
        WorkManagerTestInitHelper.closeWorkDatabase()
    }

    @Test fun stopsLocationServiceAndCancelsRealPeriodicJob() = runBlocking {
        val request = PeriodicWorkRequest.Builder(TrackingDataWorker::class.java, 15, TimeUnit.MINUTES).build()
        manager.enqueueUniquePeriodicWork(TrackingShutdown.WORK_NAME, ExistingPeriodicWorkPolicy.UPDATE, request)
            .result.get(10, TimeUnit.SECONDS)
        assertFalse(manager.getWorkInfoById(request.id).get()!!.state.isFinished)

        TrackingShutdown.complete(bgGeo, manager)

        verify(bgGeo).stopSchedule()
        verify(bgGeo).stop()
        // Shutdown must not attempt the failing upload that used to prevent stopping.
        verify(bgGeo, never()).store
        assertEquals(WorkInfo.State.CANCELLED, manager.getWorkInfoById(request.id).get()!!.state)
    }

    @Test fun refusesSuccessIfLocationServiceRemainsEnabled() = runBlocking {
        `when`(state.enabled).thenReturn(true)
        try {
            TrackingShutdown.complete(bgGeo, manager)
            fail("Shutdown must fail when location tracking is still enabled")
        } catch (expected: IllegalStateException) {
            assertTrue(expected.message!!.contains("still active"))
        }
    }

    @Test fun refusesSuccessIfLocationScheduleRemainsEnabled() = runBlocking {
        `when`(state.schedulerEnabled).thenReturn(true)
        try {
            TrackingShutdown.complete(bgGeo, manager)
            fail("Shutdown must fail when its location schedule is still enabled")
        } catch (expected: IllegalStateException) {
            assertTrue(expected.message!!.contains("still active"))
        }
    }
}
