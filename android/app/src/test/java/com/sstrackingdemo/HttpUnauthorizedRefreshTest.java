package com.sstrackingdemo;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import androidx.security.crypto.EncryptedSharedPreferences;
import androidx.security.crypto.MasterKeys;
import com.ss.tslocationmanager.APIInterfaceMethods;
import com.ss.tslocationmanager.SsBackgroundGeolocation;
import com.ss.tslocationmanager.TokenResponse;
import com.transistorsoft.locationmanager.kotlin.BGGeo;
import com.transistorsoft.locationmanager.kotlin.config.Config;
import com.transistorsoft.locationmanager.kotlin.config.ConfigEditor;
import com.transistorsoft.locationmanager.kotlin.events.HttpEvent;
import java.lang.reflect.Method;
import kotlin.jvm.functions.Function1;
import okhttp3.MediaType;
import okhttp3.ResponseBody;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.MockedStatic;
import org.mockito.MockedConstruction;
import retrofit2.Call;
import retrofit2.Callback;
import retrofit2.Response;
import retrofit2.Retrofit;
import static org.junit.Assert.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Runs the REAL 3.0.19 onHttp handler, refresh routine and Retrofit callback.
 * Only Android storage, BGGeo and network transport are mocked. No live credentials.
 * The published SDK is obfuscated: reflection names below are pinned to 3.0.19.
 * Failures after an SDK upgrade may require updating those names from its AAR.
 */
public class HttpUnauthorizedRefreshTest {
    private SsBackgroundGeolocation sdk;
    private APIInterfaceMethods api;
    private Call<TokenResponse> call;
    private SharedPreferences prefs;
    private SharedPreferences.Editor editor;
    private Config config;
    private Class<?> retrofitCache;
    private Object previousRetrofit;
    private Object previousUrl;
    private MockedStatic<MasterKeys> keys;
    private MockedStatic<EncryptedSharedPreferences> encryptedPrefs;

    @Before public void setup() throws Exception {
        Context context = mock(Context.class);
        when(context.getApplicationContext()).thenReturn(context);
        prefs = mock(SharedPreferences.class);
        editor = mock(SharedPreferences.Editor.class);
        when(prefs.getString("refresh_token", null)).thenReturn("test-refresh-token");
        when(prefs.edit()).thenReturn(editor);
        when(editor.putString(anyString(), anyString())).thenReturn(editor);
        // Android's JVM stubs do not implement the builder used by MasterKeys' initializer.
        if (usesAndroidRuntime()) {
            keys = mockStatic(MasterKeys.class);
        } else {
            KeyGenParameterSpec keySpec = mock(KeyGenParameterSpec.class);
            try (MockedConstruction<KeyGenParameterSpec.Builder> builders = mockConstruction(
                    KeyGenParameterSpec.Builder.class, withSettings().defaultAnswer(RETURNS_SELF),
                    (builder, construction) -> when(builder.build()).thenReturn(keySpec))) {
                keys = mockStatic(MasterKeys.class);
            }
        }
        keys.when(() -> MasterKeys.getOrCreate(any())).thenReturn("test-key");
        encryptedPrefs = mockStatic(EncryptedSharedPreferences.class);
        encryptedPrefs.when(() -> EncryptedSharedPreferences.create(
                anyString(), anyString(), any(Context.class), any(), any())).thenReturn(prefs);

        // Bypass the constructor's device subscriptions, but execute real SDK methods.
        sdk = mock(SsBackgroundGeolocation.class, CALLS_REAL_METHODS);
        set("a", context);
        set("s", "https://test.invalid/");
        set("u", "test-api-key");
        set("v", "test-client");
        set("h", "expired-access-token");
        set("r", "expired-access-token");
        BGGeo bgGeo = mock(BGGeo.class);
        config = mock(Config.class);
        when(bgGeo.getConfig()).thenReturn(config);
        set("b", bgGeo);

        api = mock(APIInterfaceMethods.class);
        call = mock(Call.class);
        when(api.refreshToken(anyString(), anyString(), anyString(), anyString())).thenReturn(call);
        Retrofit retrofit = mock(Retrofit.class);
        when(retrofit.create(APIInterfaceMethods.class)).thenReturn(api);
        retrofitCache = Class.forName("a.a");
        previousRetrofit = retrofitCache.getField("b").get(null);
        previousUrl = retrofitCache.getField("c").get(null);
        retrofitCache.getField("b").set(null, retrofit);
        retrofitCache.getField("c").set(null, "https://test.invalid/");
    }

    protected boolean usesAndroidRuntime() { return false; }

    @After public void cleanup() throws Exception {
        if (retrofitCache != null) {
            retrofitCache.getField("b").set(null, previousRetrofit);
            retrofitCache.getField("c").set(null, previousUrl);
        }
        if (encryptedPrefs != null) encryptedPrefs.close();
        if (keys != null) keys.close();
    }

    protected void set(String name, Object value) throws Exception {
        java.lang.reflect.Field field = SsBackgroundGeolocation.class.getField(name);
        field.setAccessible(true);
        field.set(sdk, value);
    }

    protected void onHttp(int status) throws Exception {
        HttpEvent event = mock(HttpEvent.class);
        when(event.getStatusCode()).thenReturn(status);
        when(event.isSuccess()).thenReturn(status >= 200 && status < 300);
        when(event.getResponseText()).thenReturn("test response");
        Method handler = SsBackgroundGeolocation.class.getDeclaredMethod(
                "a", SsBackgroundGeolocation.class, HttpEvent.class);
        handler.invoke(null, sdk, event);
    }

    protected void respond(Response<TokenResponse> response) {
        doAnswer(invocation -> {
            Callback<TokenResponse> callback = invocation.getArgument(0);
            callback.onResponse(call, response);
            return null;
        }).when(call).enqueue(any());
    }

    @Test public void push401RefreshesAndStoresNewTokensAndUpdatesHttpConfig() throws Exception {
        respond(Response.success(new TokenResponse("test", "", "new-access-token",
                "3600", "new-refresh-token", "bearer")));
        onHttp(401);
        verify(api).refreshToken(eq("test-api-key"), anyString(),
                eq("test-refresh-token"), eq("test-client"));
        verify(call).enqueue(any());
        assertEquals("new-access-token", SsBackgroundGeolocation.class.getField("r").get(sdk));
        verify(editor).putString("access_token", "new-access-token");
        verify(editor).putString("refresh_token", "new-refresh-token");
        verify(editor).apply();
        ArgumentCaptor<Function1> update = ArgumentCaptor.forClass(Function1.class);
        verify(config).edit(update.capture());
        ConfigEditor configEditor = mock(ConfigEditor.class, RETURNS_DEEP_STUBS);
        update.getValue().invoke(configEditor);
        verify(configEditor.getHttp()).setHeaders(
                java.util.Collections.singletonMap("Authorization", "Bearer new-access-token"));
    }

    @Test public void refresh401DoesNotReplaceToken() throws Exception {
        respond(Response.error(401, ResponseBody.create(MediaType.parse("application/json"), "{}")));
        onHttp(401);
        verify(call).enqueue(any());
        assertEquals("expired-access-token", SsBackgroundGeolocation.class.getField("r").get(sdk));
        verifyNoInteractions(editor, config);
    }

    @Test public void emptyTokenResponseDoesNotReplaceToken() throws Exception {
        respond(Response.success(new TokenResponse("test", "", "", "3600", "", "bearer")));
        onHttp(401);
        verify(call).enqueue(any());
        assertEquals("expired-access-token", SsBackgroundGeolocation.class.getField("r").get(sdk));
        verifyNoInteractions(editor, config);
    }

    @Test public void missingRefreshTokenDoesNotMakeRequest() throws Exception {
        when(prefs.getString("refresh_token", null)).thenReturn(null);
        onHttp(401);
        verifyNoInteractions(api, call, editor, config);
    }

    @Test public void callerManagedAuthenticationDoesNotRefresh() throws Exception {
        set("z", true);
        onHttp(401);
        verifyNoInteractions(api, call, editor, config);
    }

    @Test public void successfulPushDoesNotRefresh() throws Exception {
        onHttp(200);
        verifyNoInteractions(api, call, editor, config);
    }

    @Test public void serverErrorDoesNotRefresh() throws Exception {
        onHttp(500);
        verifyNoInteractions(api, call, editor, config);
    }
}
