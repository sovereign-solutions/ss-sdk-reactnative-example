package com.sstrackingdemo;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import static org.mockito.Mockito.*;

@RunWith(RobolectricTestRunner.class)
@Config(manifest = Config.NONE, sdk = 28, application = Application.class)
public class SignInPersistenceTest {
    private Context context;
    private SharedPreferences prefs;

    @Before public void setup() {
        context = RuntimeEnvironment.getApplication();
        prefs = context.getSharedPreferences("ss_tracking_pref", Context.MODE_PRIVATE);
        prefs.edit().clear().commit();
    }

    private TrackingSdkModule newProcessModule() {
        ReactApplicationContext reactContext = mock(ReactApplicationContext.class);
        when(reactContext.getSharedPreferences("ss_tracking_pref", Context.MODE_PRIVATE)).thenReturn(prefs);
        return new TrackingSdkModule(reactContext);
    }

    @Test public void offDutySignInSurvivesModuleRecreation() {
        Promise saved = mock(Promise.class);
        newProcessModule().saveSignedInUsername("  test-user  ", saved);
        verify(saved).resolve(true);
        // No tracking session was started: enabled remains false.
        Promise restored = mock(Promise.class);
        newProcessModule().getSignedInUsername(restored);
        verify(restored).resolve("test-user");
    }

    @Test public void stoppingDutyDoesNotClearSignIn() {
        newProcessModule().saveSignedInUsername("test-user", mock(Promise.class));
        prefs.edit().putBoolean("tracking_enabled", false).commit();
        Promise restored = mock(Promise.class);
        newProcessModule().getSignedInUsername(restored);
        verify(restored).resolve("test-user");
    }

    @Test public void explicitSignOutStaysSignedOutEvenWithOldTrackingUsername() {
        prefs.edit().putBoolean("tracking_enabled", true)
                .putString("tracking_username", "old-user").commit();
        newProcessModule().saveSignedInUsername("", mock(Promise.class));
        Promise restored = mock(Promise.class);
        newProcessModule().getSignedInUsername(restored);
        verify(restored).resolve("");
    }

    @Test public void existingOnDutyInstallRestoresLegacyUsername() {
        prefs.edit().putBoolean("tracking_enabled", true)
                .putString("tracking_username", "existing-user").commit();
        Promise restored = mock(Promise.class);
        newProcessModule().getSignedInUsername(restored);
        verify(restored).resolve("existing-user");
    }
}
