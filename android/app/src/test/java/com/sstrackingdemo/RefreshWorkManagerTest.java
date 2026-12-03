package com.sstrackingdemo;

import android.app.Application;
import android.content.Context;
import androidx.work.Configuration;
import androidx.work.ListenableWorker;
import androidx.work.NetworkType;
import androidx.work.WorkInfo;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerFactory;
import androidx.work.WorkerParameters;
import androidx.work.impl.WorkManagerImpl;
import androidx.work.impl.model.WorkSpec;
import androidx.work.testing.SynchronousExecutor;
import androidx.work.testing.WorkManagerTestInitHelper;
import com.ss.tslocationmanager.TokenResponse;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import retrofit2.Response;
import okhttp3.MediaType;
import okhttp3.ResponseBody;
import static org.junit.Assert.*;

/** Real WorkManager + in-memory database; Android runs under Robolectric.
 * Inherits the actual SDK 401/refresh fixture. Only worker execution is replaced
 * with a no-op: this suite tests scheduling, not tracking network requests.
 */
@RunWith(RobolectricTestRunner.class)
@Config(manifest = Config.NONE, sdk = 28, application = Application.class)
public class RefreshWorkManagerTest extends HttpUnauthorizedRefreshTest {
    private static final String WORK_NAME = "ss_periodic_tracking_work";
    private WorkManager manager;

    @Override protected boolean usesAndroidRuntime() { return true; }

    @Before public void initializeWorkManager() throws Exception {
        Context context = RuntimeEnvironment.getApplication();
        Configuration configuration = new Configuration.Builder()
                .setExecutor(new SynchronousExecutor())
                .setWorkerFactory(new WorkerFactory() {
                    @Override public ListenableWorker createWorker(Context appContext,
                            String workerClassName, WorkerParameters parameters) {
                        return new Worker(appContext, parameters) {
                            @Override public Result doWork() { return Result.success(); }
                        };
                    }
                }).build();
        WorkManagerTestInitHelper.initializeTestWorkManager(context, configuration);
        manager = WorkManager.getInstance(context);
        set("a", context);
        // SDK registration data needed to reach its actual scheduler.
        set("n", "test-driver");
        set("o", "test-device");
        set("p", 123L);
        set("q", "test-tracker");
    }

    @After public void stopWorkManager() throws Exception {
        if (manager != null) manager.cancelAllWork().getResult().get(10, TimeUnit.SECONDS);
        WorkManagerTestInitHelper.closeWorkDatabase();
    }

    private WorkSpec scheduledWork() throws Exception {
        List<WorkInfo> work = manager.getWorkInfosForUniqueWork(WORK_NAME).get(10, TimeUnit.SECONDS);
        assertEquals("Exactly one unique periodic tracking job expected", 1, work.size());
        assertFalse(work.get(0).getState().isFinished());
        return ((WorkManagerImpl) manager).getWorkDatabase().workSpecDao()
                .getWorkSpec(work.get(0).getId().toString());
    }

    private void refreshWith(String token) throws Exception {
        respond(Response.success(new TokenResponse("test", "", token,
                "3600", "new-refresh-token", "bearer")));
        onHttp(401);
    }

    @Test public void refreshSchedulesRealPeriodicWorkWithNewToken() throws Exception {
        refreshWith("first-access-token");
        WorkSpec work = scheduledWork();
        assertNotNull(work);
        assertEquals("com.ss.tslocationmanager.TrackingDataWorker", work.workerClassName);
        assertEquals(TimeUnit.MINUTES.toMillis(15), work.intervalDuration);
        assertEquals(NetworkType.CONNECTED, work.constraints.getRequiredNetworkType());
        assertEquals("first-access-token", work.input.getString("access_token"));
        assertEquals("https://test.invalid/", work.input.getString("base_url"));
        assertEquals("test-driver", work.input.getString("driver"));
        assertEquals("test-device", work.input.getString("device_id"));
        assertEquals(123L, work.input.getLong("session_id", -1));
        assertEquals("test-tracker", work.input.getString("tracker_id"));
    }

    @Test public void secondRefreshUpdatesExistingJobWithoutDuplicate() throws Exception {
        refreshWith("first-access-token");
        String originalId = scheduledWork().id;
        refreshWith("second-access-token");
        WorkSpec updated = scheduledWork();
        assertEquals("UPDATE should retain the unique job", originalId, updated.id);
        assertEquals("second-access-token", updated.input.getString("access_token"));
    }

    @Test public void failedRefreshPreservesExistingScheduledToken() throws Exception {
        refreshWith("first-access-token");
        String originalId = scheduledWork().id;
        respond(Response.error(401, ResponseBody.create(MediaType.parse("application/json"), "{}")));
        onHttp(401);
        WorkSpec unchanged = scheduledWork();
        assertEquals(originalId, unchanged.id);
        assertEquals("first-access-token", unchanged.input.getString("access_token"));
    }
}
