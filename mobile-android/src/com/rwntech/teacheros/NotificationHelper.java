package com.rwntech.teacheros;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

public final class NotificationHelper {

    public static final String BASE_URL = "https://rwnteah.vercel.app";
    public static final String CHANNEL_ID = "rwn_announcements";
    public static final String CHANNEL_NAME = "إعلانات RWN Tech";
    public static final String CHANNEL_DESC = "تنبيهات الإعلانات الجديدة وحالة الحساب من RWN Tech";

    private static final String PREFS_NAME = "rwn_teacher_prefs";
    private static final String KEY_TOKEN = "auth_token";
    private static final String KEY_DEVICE_ID = "device_id";
    private static final String KEY_NOTIFIED_IDS = "notified_announcement_ids";
    private static final String KEY_SUSPENDED_NOTIFIED = "suspended_notified";

    private NotificationHelper() {}

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String getToken(Context ctx) {
        return prefs(ctx).getString(KEY_TOKEN, "");
    }

    public static void setToken(Context ctx, String token) {
        prefs(ctx).edit()
                .putString(KEY_TOKEN, token == null ? "" : token.trim())
                .putBoolean(KEY_SUSPENDED_NOTIFIED, false)
                .apply();
    }

    public static void clearSession(Context ctx) {
        prefs(ctx).edit()
                .remove(KEY_TOKEN)
                .putBoolean(KEY_SUSPENDED_NOTIFIED, false)
                .apply();
    }

    public static String getDeviceId(Context ctx) {
        SharedPreferences sp = prefs(ctx);
        String id = sp.getString(KEY_DEVICE_ID, "");
        if (id == null || id.isEmpty()) {
            id = "android-" + UUID.randomUUID().toString();
            sp.edit().putString(KEY_DEVICE_ID, id).apply();
        }
        return id;
    }

    public static Set<String> getNotifiedIds(Context ctx) {
        Set<String> stored = prefs(ctx).getStringSet(KEY_NOTIFIED_IDS, null);
        return stored == null ? new HashSet<>() : new HashSet<>(stored);
    }

    public static void addNotifiedId(Context ctx, String id) {
        if (id == null || id.isEmpty()) return;
        Set<String> set = getNotifiedIds(ctx);
        set.add(id);
        prefs(ctx).edit().putStringSet(KEY_NOTIFIED_IDS, set).apply();
    }

    public static boolean isSuspendedNotified(Context ctx) {
        return prefs(ctx).getBoolean(KEY_SUSPENDED_NOTIFIED, false);
    }

    public static void setSuspendedNotified(Context ctx, boolean notified) {
        prefs(ctx).edit().putBoolean(KEY_SUSPENDED_NOTIFIED, notified).apply();
    }

    public static void ensureChannel(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing != null) return;
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription(CHANNEL_DESC);
            channel.enableLights(true);
            channel.setLightColor(Color.parseColor("#3B82F6"));
            channel.enableVibration(true);
            nm.createNotificationChannel(channel);
        }
    }

    @SuppressWarnings("deprecation")
    public static void showNotification(Context ctx, int notifId, String title, String body, String openTab) {
        if (Build.VERSION.SDK_INT >= 33) {
            if (ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        ensureChannel(ctx);

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        Intent intent = new Intent(ctx, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra("open_tab", openTab == null || openTab.isEmpty() ? "announcements" : openTab);

        PendingIntent pi = PendingIntent.getActivity(
                ctx,
                notifId,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            builder = new Notification.Builder(ctx, CHANNEL_ID);
        } else {
            builder = new Notification.Builder(ctx);
            builder.setPriority(Notification.PRIORITY_HIGH);
            builder.setDefaults(Notification.DEFAULT_ALL);
        }

        String safeTitle = (title == null || title.trim().isEmpty()) ? "RWN Teacher OS" : title.trim();
        String safeBody = body == null ? "" : body.trim();

        builder.setSmallIcon(R.drawable.ic_stat_rwn)
                .setColor(Color.parseColor("#2563EB"))
                .setContentTitle(safeTitle)
                .setContentText(safeBody)
                .setStyle(new Notification.BigTextStyle().bigText(safeBody))
                .setAutoCancel(true)
                .setContentIntent(pi);

        nm.notify(notifId, builder.build());
    }
}
