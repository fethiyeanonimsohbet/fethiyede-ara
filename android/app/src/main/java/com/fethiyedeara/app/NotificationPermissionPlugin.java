package com.fethiyedeara.app;

import android.Manifest;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "NotificationPermission",
    permissions = {
        @Permission(
            strings = { Manifest.permission.POST_NOTIFICATIONS },
            alias = "notifications"
        )
    }
)
public class NotificationPermissionPlugin extends Plugin {

    private JSObject buildStatusPayload() {
        JSObject result = new JSObject();
        boolean systemEnabled = false;
        try {
            systemEnabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        } catch (Exception ignored) {
            systemEnabled = true;
        }

        String status;
        boolean requiresRuntimePrompt = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU;

        if (!requiresRuntimePrompt) {
            status = systemEnabled ? PermissionState.GRANTED.toString() : PermissionState.DENIED.toString();
        } else {
            PermissionState permState = getPermissionState("notifications");
            if (permState == null) {
                permState = PermissionState.PROMPT;
            }
            if (permState == PermissionState.GRANTED && !systemEnabled) {
                status = PermissionState.DENIED.toString();
            } else {
                status = permState.toString();
            }
        }

        result.put("status", status);
        result.put("systemEnabled", systemEnabled);
        result.put("requiresRuntimePrompt", requiresRuntimePrompt);
        result.put("sdkInt", Build.VERSION.SDK_INT);
        return result;
    }

    @PluginMethod
    public void getNotificationStatus(PluginCall call) {
        try {
            call.resolve(buildStatusPayload());
        } catch (Exception ex) {
            call.reject("Bildirim izin durumu okunamadı.", ex);
        }
    }

    @PluginMethod
    public void requestNotificationPermission(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
                call.resolve(buildStatusPayload());
                return;
            }

            PermissionState current = getPermissionState("notifications");
            if (current == PermissionState.GRANTED) {
                call.resolve(buildStatusPayload());
                return;
            }

            requestPermissionForAlias("notifications", call, "handleNotificationPermissionResult");
        } catch (Exception ex) {
            call.reject("Bildirim izni istenemedi.", ex);
        }
    }

    @PermissionCallback
    private void handleNotificationPermissionResult(PluginCall call) {
        if (call == null) {
            return;
        }
        try {
            call.resolve(buildStatusPayload());
        } catch (Exception ex) {
            call.reject("Bildirim izni sonucu işlenemedi.", ex);
        }
    }

    @PluginMethod
    public void openAppNotificationSettings(PluginCall call) {
        JSObject result = new JSObject();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.fromParts("package", getContext().getPackageName(), null));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            result.put("opened", true);
            call.resolve(result);
        } catch (Exception primaryEx) {
            try {
                Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                    .setData(Uri.fromParts("package", getContext().getPackageName(), null))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                result.put("opened", true);
                call.resolve(result);
            } catch (Exception fallbackEx) {
                result.put("opened", false);
                call.resolve(result);
            }
        }
    }
}
