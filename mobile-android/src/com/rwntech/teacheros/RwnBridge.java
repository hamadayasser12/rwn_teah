package com.rwntech.teacheros;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class RwnBridge {

    private final MainActivity activity;
    private final AppDb db;
    private final ExecutorService httpPool = Executors.newFixedThreadPool(4);

    public RwnBridge(MainActivity activity, AppDb db) {
        this.activity = activity;
        this.db = db;
    }

    @JavascriptInterface
    public String query(String sql, String paramsJson) {
        return db.queryJson(sql, paramsJson);
    }

    @JavascriptInterface
    public String exec(String sql, String paramsJson) {
        return db.execJson(sql, paramsJson);
    }

    @JavascriptInterface
    public String batch(String statementsJson) {
        return db.batchJson(statementsJson);
    }

    @JavascriptInterface
    public void request(final String callbackId, final String method, final String path, final String bodyJson) {
        httpPool.execute(() -> {
            int status = -1;
            String bodyText = "";
            HttpURLConnection conn = null;
            try {
                String normalizedPath = path == null ? "" : (path.startsWith("/") ? path : "/" + path);
                URL url = new URL(NotificationHelper.BASE_URL + normalizedPath);
                conn = (HttpURLConnection) url.openConnection();
                String upperMethod = (method == null || method.isEmpty()) ? "GET" : method.toUpperCase(Locale.US);
                conn.setRequestMethod(upperMethod);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(20000);
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                conn.setRequestProperty("User-Agent", "RWNTeacherOSAndroid/2.0.0");

                String token = NotificationHelper.getToken(activity);
                if (token != null && !token.isEmpty()) {
                    conn.setRequestProperty("Authorization", "Bearer " + token);
                }

                if ("POST".equals(upperMethod) || "PATCH".equals(upperMethod) || "PUT".equals(upperMethod)) {
                    conn.setDoOutput(true);
                    byte[] payload = (bodyJson == null ? "{}" : bodyJson).getBytes(StandardCharsets.UTF_8);
                    conn.setFixedLengthStreamingMode(payload.length);
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(payload);
                        os.flush();
                    }
                }

                status = conn.getResponseCode();
                InputStream stream = (status >= 200 && status < 400) ? conn.getInputStream() : conn.getErrorStream();
                if (stream != null) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = reader.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                    bodyText = sb.toString();
                }
            } catch (Exception e) {
                status = -1;
                bodyText = "";
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }

            final int finalStatus = status;
            final String finalBody = bodyText;
            activity.runOnUiThread(() -> {
                String js = "if (window.RWNBridge && window.RWNBridge.resolve) { window.RWNBridge.resolve(" +
                        JSONObject.quote(callbackId == null ? "" : callbackId) + ", " +
                        finalStatus + ", " +
                        JSONObject.quote(finalBody) +
                        "); }";
                activity.evalJs(js);
            });
        });
    }

    @JavascriptInterface
    public void setToken(String token) {
        NotificationHelper.setToken(activity, token);
        AnnouncementPollService.schedule(activity);
    }

    @JavascriptInterface
    public String getToken() {
        return NotificationHelper.getToken(activity);
    }

    @JavascriptInterface
    public void clearSession() {
        NotificationHelper.clearSession(activity);
    }

    @JavascriptInterface
    public String getDeviceId() {
        return NotificationHelper.getDeviceId(activity);
    }

    @JavascriptInterface
    public String appVersion() {
        return "2.0.0";
    }

    @JavascriptInterface
    public void toast(final String message) {
        if (message == null || message.isEmpty()) return;
        activity.runOnUiThread(() -> Toast.makeText(activity, message, Toast.LENGTH_SHORT).show());
    }

    @SuppressWarnings("deprecation")
    @JavascriptInterface
    public void vibrate(int ms) {
        try {
            Vibrator vibrator = (Vibrator) activity.getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator == null || !vibrator.hasVibrator()) return;
            long duration = Math.max(10, Math.min(ms, 500));
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrator.vibrate(duration);
            }
        } catch (Exception ignored) {
        }
    }

    @JavascriptInterface
    public void openExternal(final String url) {
        if (url == null || url.trim().isEmpty()) return;
        activity.runOnUiThread(() -> activity.openExternalIntent(new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()))));
    }

    @JavascriptInterface
    public void shareText(final String text) {
        if (text == null || text.isEmpty()) return;
        activity.runOnUiThread(() -> {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
            activity.openExternalIntent(Intent.createChooser(sendIntent, "مشاركة عبر"));
        });
    }

    @JavascriptInterface
    public String exportBackup() {
        try {
            String json = db.exportBackupJson();
            byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
            String stamp = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(new Date());
            String fileName = "RWN-Teacher-Backup-" + stamp + ".json";

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, fileName);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                Uri uri = activity.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return "";
                try (OutputStream os = activity.getContentResolver().openOutputStream(uri)) {
                    if (os == null) return "";
                    os.write(bytes);
                    os.flush();
                }
                values.clear();
                values.put(MediaStore.Downloads.IS_PENDING, 0);
                activity.getContentResolver().update(uri, values, null, null);
                return fileName;
            } else {
                File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!dir.exists()) {
                    dir.mkdirs();
                }
                File outFile = new File(dir, fileName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                } catch (Exception permEx) {
                    File appDir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (appDir == null) return "";
                    if (!appDir.exists()) appDir.mkdirs();
                    File fallbackFile = new File(appDir, fileName);
                    try (FileOutputStream fos = new FileOutputStream(fallbackFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                }
                return fileName;
            }
        } catch (Exception e) {
            return "";
        }
    }

    @JavascriptInterface
    public void importBackup() {
        activity.runOnUiThread(activity::launchBackupImportPicker);
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        activity.runOnUiThread(activity::requestNotificationPermissionIfNeeded);
    }

    @JavascriptInterface
    public void showNotification(String title, String body) {
        int id = 20000 + (int) (System.currentTimeMillis() % 30000);
        NotificationHelper.showNotification(activity, id, title, body, "announcements");
    }

    @JavascriptInterface
    public void markAnnouncementNotified(String id) {
        NotificationHelper.addNotifiedId(activity, id);
    }

    @JavascriptInterface
    public void ready() {
        activity.runOnUiThread(activity::onAppReady);
    }

    public void shutdown() {
        httpPool.shutdownNow();
    }
}
