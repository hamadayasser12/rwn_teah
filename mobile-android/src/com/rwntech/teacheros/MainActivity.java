package com.rwntech.teacheros;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {

    private static final String ASSET_INDEX_URL = "file:///android_asset/app/index.html";
    private static final String ASSET_PREFIX = "file:///android_asset/";
    private static final int CAMERA_PERMISSION_REQUEST = 1002;
    private static final int BACKUP_IMPORT_REQUEST = 1003;
    private static final int NOTIFICATION_PERMISSION_REQUEST = 1004;

    private static final int COLOR_BG = Color.parseColor("#080C16");
    private static final int COLOR_TEXT = Color.parseColor("#F8FAFC");
    private static final int COLOR_MUTED = Color.parseColor("#94A3B8");

    private WebView webView;
    private View splashOverlay;
    private AppDb appDb;
    private RwnBridge rwnBridge;
    private PermissionRequest pendingWebPermissionRequest;
    private long lastBackPressMs = 0L;
    private boolean appReady = false;
    private boolean splashDismissed = false;
    private String pendingOpenTab = null;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(COLOR_BG);
            window.setNavigationBarColor(COLOR_BG);
            if (Build.VERSION.SDK_INT >= 30) {
                window.setDecorFitsSystemWindows(true);
                WindowInsetsController controller = window.getInsetsController();
                if (controller != null) {
                    controller.setSystemBarsAppearance(
                            0,
                            WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS |
                                    WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                    );
                }
            }
        }

        NotificationHelper.ensureChannel(this);
        AnnouncementPollService.schedule(this);

        if (getIntent() != null) {
            String tab = getIntent().getStringExtra("open_tab");
            if (tab != null && !tab.isEmpty()) {
                pendingOpenTab = tab;
            }
        }

        appDb = new AppDb(this);
        rwnBridge = new RwnBridge(this, appDb);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(COLOR_BG);
        root.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() |
                                WindowInsets.Type.displayCutout() |
                                WindowInsets.Type.ime()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        webView = new WebView(this);
        webView.setBackgroundColor(COLOR_BG);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        root.addView(webView);

        splashOverlay = buildSplashOverlay();
        root.addView(splashOverlay, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        setContentView(root);
        configureWebView();
        webView.loadUrl(ASSET_INDEX_URL);

        // Fallback splash dismissal after max 2000ms
        mainHandler.postDelayed(this::hideSplashOverlay, 2000L);
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " RWNTeacherOSAndroid/2.0.0");

        webView.addJavascriptInterface(rwnBridge, "RWN");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String full = uri.toString();
                if (full.startsWith(ASSET_PREFIX)) {
                    return false;
                }
                String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
                if ("http".equals(scheme) || "https".equals(scheme) ||
                        "tel".equals(scheme) || "mailto".equals(scheme) ||
                        "whatsapp".equals(scheme) || "sms".equals(scheme)) {
                    openExternalIntent(new Intent(Intent.ACTION_VIEW, uri));
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean needsCamera = false;
                    for (String res : request.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                            needsCamera = true;
                            break;
                        }
                    }
                    if (!needsCamera) {
                        request.deny();
                        return;
                    }
                    if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                    } else {
                        pendingWebPermissionRequest = request;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA_PERMISSION_REQUEST);
                    }
                });
            }
        });
    }

    private View buildSplashOverlay() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(COLOR_BG);
        box.setPadding(dp(32), dp(32), dp(32), dp(32));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.rwn_logo);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(dp(108), dp(108));
        lp.bottomMargin = dp(18);
        box.addView(logo, lp);

        TextView title = new TextView(this);
        title.setText("RWN Teacher OS");
        title.setTextColor(COLOR_TEXT);
        title.setTextSize(22);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView sub = new TextView(this);
        sub.setText("نظام إدارة السنتر أوفلاين");
        sub.setTextColor(COLOR_MUTED);
        sub.setTextSize(13);
        sub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        subLp.topMargin = dp(6);
        subLp.bottomMargin = dp(22);
        box.addView(sub, subLp);

        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminate(true);
        box.addView(spinner, new LinearLayout.LayoutParams(dp(30), dp(30)));

        return box;
    }

    public void onAppReady() {
        appReady = true;
        hideSplashOverlay();
        if (pendingOpenTab != null && !pendingOpenTab.isEmpty()) {
            String tab = pendingOpenTab;
            pendingOpenTab = null;
            evalJs("if (window.RWNBridge && window.RWNBridge.openTab) { window.RWNBridge.openTab(" + JSONObject.quote(tab) + "); }");
        }
    }

    public void hideSplashOverlay() {
        if (splashDismissed || splashOverlay == null) return;
        splashDismissed = true;
        splashOverlay.animate().alpha(0f).setDuration(220).withEndAction(() -> {
            if (splashOverlay != null) {
                splashOverlay.setVisibility(View.GONE);
            }
        }).start();
    }

    public void evalJs(final String script) {
        if (webView == null || script == null) return;
        runOnUiThread(() -> {
            if (webView != null) {
                webView.evaluateJavascript(script, null);
            }
        });
    }

    public void openExternalIntent(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "مفيش تطبيق مناسب لفتح الرابط ده", Toast.LENGTH_SHORT).show();
        }
    }

    public void launchBackupImportPicker() {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/json",
                    "text/plain",
                    "application/octet-stream"
            });
            startActivityForResult(Intent.createChooser(intent, "اختار ملف النسخة الاحتياطية (JSON)"), BACKUP_IMPORT_REQUEST);
        } catch (Exception e) {
            notifyBackupImported(false, "تعذر فتح مدير الملفات");
        }
    }

    public void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, NOTIFICATION_PERMISSION_REQUEST);
            } else {
                Toast.makeText(this, "الإشعارات مفعّلة بالفعل", Toast.LENGTH_SHORT).show();
            }
        } else {
            Toast.makeText(this, "الإشعارات مفعّلة", Toast.LENGTH_SHORT).show();
        }
    }

    private void notifyBackupImported(boolean ok, String message) {
        evalJs("if (window.RWNBridge && window.RWNBridge.onBackupImported) { window.RWNBridge.onBackupImported(" +
                (ok ? "true" : "false") + ", " + JSONObject.quote(message) + "); }");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null) {
            String tab = intent.getStringExtra("open_tab");
            if (tab != null && !tab.isEmpty()) {
                if (appReady) {
                    evalJs("if (window.RWNBridge && window.RWNBridge.openTab) { window.RWNBridge.openTab(" + JSONObject.quote(tab) + "); }");
                } else {
                    pendingOpenTab = tab;
                }
            }
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (appReady) {
            evalJs("if (window.RWNBridge && window.RWNBridge.onResume) { window.RWNBridge.onResume(); }");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == BACKUP_IMPORT_REQUEST) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                return;
            }
            final Uri uri = data.getData();
            new Thread(() -> {
                try (InputStream is = getContentResolver().openInputStream(uri)) {
                    if (is == null) {
                        notifyBackupImported(false, "تعذر قراءة الملف المختار");
                        return;
                    }
                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int len;
                    while ((len = is.read(buf)) != -1) {
                        baos.write(buf, 0, len);
                    }
                    String content = new String(baos.toByteArray(), StandardCharsets.UTF_8);
                    int count = appDb.importBackupJson(content);
                    notifyBackupImported(true, "تم استعادة النسخة الاحتياطية بنجاح (" + count + " سجل)");
                } catch (Exception e) {
                    notifyBackupImported(false, "ملف النسخة الاحتياطية تالف أو غير صالح");
                }
            }).start();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CAMERA_PERMISSION_REQUEST && pendingWebPermissionRequest != null) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                pendingWebPermissionRequest.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            } else {
                pendingWebPermissionRequest.deny();
                Toast.makeText(this, "لازم تسمح بصلاحية الكاميرا لمسح الباركود", Toast.LENGTH_LONG).show();
            }
            pendingWebPermissionRequest = null;
        } else if (requestCode == NOTIFICATION_PERMISSION_REQUEST) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                Toast.makeText(this, "تم تفعيل الإشعارات بنجاح", Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(window.RWNBridge && window.RWNBridge.onBack) ? window.RWNBridge.onBack() : ''",
                result -> {
                    if ("\"handled\"".equals(result)) {
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastBackPressMs < 2000L) {
                        finish();
                    } else {
                        lastBackPressMs = now;
                        Toast.makeText(MainActivity.this, "اضغط رجوع مرة تانية للخروج", Toast.LENGTH_SHORT).show();
                    }
                }
        );
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (rwnBridge != null) {
            rwnBridge.shutdown();
        }
        if (webView != null) {
            webView.removeJavascriptInterface("RWN");
            webView.destroy();
        }
        if (appDb != null) {
            appDb.close();
        }
        super.onDestroy();
    }
}
