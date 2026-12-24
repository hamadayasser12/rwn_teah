package com.rwntech.teacheros;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class AnnouncementPollService extends JobService {

    public static final int JOB_ID = 4201;
    private static final long PERIOD_MS = 15L * 60L * 1000L;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    public static void schedule(Context ctx) {
        JobScheduler scheduler = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null) return;
        JobInfo existing = scheduler.getPendingJob(JOB_ID);
        if (existing != null) return;

        ComponentName serviceName = new ComponentName(ctx, AnnouncementPollService.class);
        JobInfo jobInfo = new JobInfo.Builder(JOB_ID, serviceName)
                .setPeriodic(PERIOD_MS)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build();
        try {
            scheduler.schedule(jobInfo);
        } catch (Exception ignored) {
        }
    }

    @Override
    public boolean onStartJob(final JobParameters params) {
        executor.execute(() -> {
            try {
                pollServer();
            } catch (Exception ignored) {
            } finally {
                jobFinished(params, false);
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }

    private void pollServer() {
        String token = NotificationHelper.getToken(this);
        if (token == null || token.isEmpty()) {
            return;
        }

        HttpURLConnection conn = null;
        try {
            URL url = new URL(NotificationHelper.BASE_URL + "/api/mobile/status");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("Authorization", "Bearer " + token);
            conn.setRequestProperty("User-Agent", "RWNTeacherOSAndroid/2.0.0");

            int code = conn.getResponseCode();
            if (code != 200) {
                return;
            }

            StringBuilder sb = new StringBuilder();
            try (InputStream is = conn.getInputStream();
                 BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }

            JSONObject json = new JSONObject(sb.toString());
            String status = json.optString("status", "");

            if ("SUSPENDED".equals(status)) {
                if (!NotificationHelper.isSuspendedNotified(this)) {
                    String msg = json.optString("message", "برجاء التواصل مع الدعم الفني لـ RWN Tech");
                    NotificationHelper.showNotification(this, 9001, "تم إيقاف حسابك", msg, "home");
                    NotificationHelper.setSuspendedNotified(this, true);
                }
            } else if ("ACTIVE".equals(status)) {
                NotificationHelper.setSuspendedNotified(this, false);
            }

            JSONArray announcements = json.optJSONArray("announcements");
            if (announcements != null) {
                Set<String> notified = NotificationHelper.getNotifiedIds(this);
                for (int i = 0; i < announcements.length(); i++) {
                    JSONObject item = announcements.optJSONObject(i);
                    if (item == null) continue;
                    String id = item.optString("id", "");
                    if (id.isEmpty() || notified.contains(id)) continue;

                    String title = item.optString("title", "إعلان جديد من RWN Tech");
                    String desc = item.optString("description", "");
                    int notifId = 10000 + Math.abs(id.hashCode() % 50000);
                    NotificationHelper.showNotification(this, notifId, title, desc, "announcements");
                    NotificationHelper.addNotifiedId(this, id);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }
}
