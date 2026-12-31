package com.dynawave.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Environment;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import android.os.Bundle;
import android.webkit.ConsoleMessage;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.view.Gravity;
import android.widget.FrameLayout;
import android.widget.TextView;

public class MainActivity extends Activity {
    private WebView webView;
    private TextView diagnosticView;
    private static final String PUBLIC_MANIFEST = "https://raw.githubusercontent.com/birutegaiduliene-gif/defenet-not-dynawave/main/updates/public/manifest.json";
    private long pendingDownloadId = -1;
    private final BroadcastReceiver updateReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
            long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
            if (id != pendingDownloadId) return;
            DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            Uri apkUri = manager.getUriForDownloadedFile(id);
            if (apkUri == null) {
                showDiagnostic("DYNAWAVE update failed", "The downloaded update could not be opened.");
                return;
            }
            Intent install = new Intent(Intent.ACTION_VIEW);
            install.setDataAndType(apkUri, "application/vnd.android.package-archive");
            install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(install);
        }
    };

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 19, 28));
        getWindow().setNavigationBarColor(Color.rgb(16, 19, 28));
        getWindow().getDecorView().setSystemUiVisibility(0);

        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        webView.addJavascriptInterface(new OrientationBridge(), "DYNAWAVE");
        webView.setBackgroundColor(Color.rgb(9, 14, 24));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (url == null || !url.startsWith("file:///android_asset/index.html")) return;
                String check = "(function(){var m=document.getElementById('menu'),r=document.getElementById('dwStartupRecovery'),g=document.getElementById('game'),a=document.getElementById('auth'),sp=document.getElementById('settingsPanel'),c=document.getElementById('dwChatPanel');if(m){m.classList.remove('hidden');m.style.setProperty('display','block','important');m.style.setProperty('visibility','visible','important');m.style.setProperty('opacity','1','important');}if(g)g.style.display='none';if(a)a.classList.add('hidden');if(sp)sp.classList.add('hidden');if(c)c.classList.add('hidden');var hero=m&&m.querySelector('.welcome-row'),nav=m&&m.querySelector('.dw-bottom-nav'),h=m?Math.round(m.getBoundingClientRect().height):0,hh=hero?Math.round(hero.getBoundingClientRect().height):0,nh=nav?Math.round(nav.getBoundingClientRect().height):0;var ok=!!(m&&hero&&nav&&h>0&&hh>0);if(ok){if(r)r.style.setProperty('display','none','important');return 'HOME_OK | menu='+h+' | hero='+hh+' | nav='+nh+' | multiplayer='+!!window.io+' (not required for home)';}var b=document.body;return 'HOME_CONTENT_MISSING | menu='+!!m+' | hero='+!!hero+' | nav='+!!nav+' | height='+h+' | heroHeight='+hh+' | ready='+document.readyState+' | title='+document.title+' | multiplayerLibrary='+!!window.io+' (connection is separate) | body='+(b?b.innerText.slice(0,700):'NO BODY')+' | ids='+Array.from(document.querySelectorAll('[id]')).slice(0,45).map(x=>x.id).join(',');})()";
                final int[] attempts = {0};
                Runnable[] verify = new Runnable[1];
                verify[0] = () -> {
                    attempts[0]++;
                    view.evaluateJavascript(check, value -> {
                        if (value != null && value.contains("HOME_OK")) {
                            if (diagnosticView != null) diagnosticView.setVisibility(TextView.GONE);
                        } else if (attempts[0] < 4) {
                            view.postDelayed(verify[0], 650);
                        } else {
                            showDiagnostic("DYNAWAVE home-screen check (multiplayer is separate)", value == null ? "No result from the home-screen check." : value);
                        }
                    });
                };
                view.postDelayed(verify[0], 250);
            }

            @Override public void onReceivedError(WebView view, android.webkit.WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) showDiagnostic("DYNAWAVE page loading error", error.getDescription().toString());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage message) {
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    String detail = message.message() == null ? "Unknown JavaScript error" : message.message();
                    // Ignore routine network/library logging; surface actual uncaught code exceptions.
                    boolean isCodeError = detail.contains("Uncaught")
                        || detail.contains("SyntaxError")
                        || detail.contains("ReferenceError")
                        || detail.contains("TypeError")
                        || detail.contains("Cannot read properties");
                    if (isCodeError && !detail.startsWith("[DYNAWAVE]")) {
                        if (detail.length() > 700) detail = detail.substring(0, 700) + "…";
                        showDiagnostic("DYNAWAVE JavaScript error", detail + " (line " + message.lineNumber() + ")");
                    }
                }
                return true;
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));
        diagnosticView = new TextView(this);
        diagnosticView.setVisibility(TextView.GONE);
        diagnosticView.setTextColor(Color.WHITE);
        diagnosticView.setTextSize(12);
        diagnosticView.setTypeface(Typeface.MONOSPACE);
        diagnosticView.setBackgroundColor(Color.rgb(120, 35, 45));
        diagnosticView.setPadding(14, 12, 14, 12);
        diagnosticView.setGravity(Gravity.CENTER_VERTICAL);
        FrameLayout.LayoutParams diagnosticParams = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        root.addView(diagnosticView, diagnosticParams);
        setContentView(root);
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            registerReceiver(updateReceiver, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(updateReceiver, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE));
        }
        webView.loadUrl("file:///android_asset/index.html");
        checkForPublicUpdate(false);
    }


    private int installedVersionCode() {
        try {
            android.content.pm.PackageInfo info = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (android.os.Build.VERSION.SDK_INT >= 28) return (int) info.getLongVersionCode();
            return info.versionCode;
        } catch (Exception e) { return 0; }
    }

    private void checkForPublicUpdate(boolean manual) {
        new Thread(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(PUBLIC_MANIFEST + "?t=" + System.currentTimeMillis()).openConnection();
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream()));
                StringBuilder body = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) body.append(line);
                reader.close();
                JSONObject manifest = new JSONObject(body.toString());
                int latestCode = manifest.optInt("versionCode", 0);
                String latestName = manifest.optString("versionName", "new version");
                String apkUrl = manifest.optString("apkUrl", "");
                if ("public".equals(manifest.optString("channel", "public")) &&
                    latestCode > installedVersionCode() && apkUrl.startsWith("https://")) {
                    runOnUiThread(() -> downloadPublicUpdate(apkUrl, latestName));
                } else if (manual) {
                    notifyUpdateCheck(latestCode > 0 ? "DYNAWAVE is already up to date." : "Could not read the public update version.");
                }
            } catch (Exception ignored) {
                if (manual) notifyUpdateCheck("Update check failed. Check your internet connection and try again.");
                // Update checks are optional; offline users can continue using DYNAWAVE.
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    private void downloadPublicUpdate(String apkUrl, String versionName) {
        try {
            DownloadManager manager = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(apkUrl));
            request.setTitle("DYNAWAVE " + versionName);
            request.setDescription("Downloading official DYNAWAVE update");
            request.setMimeType("application/vnd.android.package-archive");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "DYNAWAVE-update.apk");
            pendingDownloadId = manager.enqueue(request);
            notifyUpdateCheck("New update found. Download started automatically.");
        } catch (Exception e) {
            notifyUpdateCheck("Could not start the update download.");
            showDiagnostic("DYNAWAVE update failed", e.getMessage() == null ? "Could not start download." : e.getMessage());
        }
    }

    private void notifyUpdateCheck(String message) {
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript("if(window.dwUpdateCheckResult)window.dwUpdateCheckResult(" + JSONObject.quote(message) + ")", null);
        });
    }

    private void showDiagnostic(String title, String detail) {
        runOnUiThread(() -> {
            if (diagnosticView == null) return;
            diagnosticView.setText(title + "\\n" + detail);
            diagnosticView.setVisibility(TextView.VISIBLE);
        });
    }

    private class OrientationBridge {
        @JavascriptInterface public void testPublicUpdate() { checkForPublicUpdate(true); }
        @JavascriptInterface public void setOrientation(String mode) {
            runOnUiThread(() -> setRequestedOrientation("landscape".equals(mode)
                ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
        }
    }

    @Override public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("(function(){var g=document.getElementById('game');if(g&&g.style.display==='block'){if(typeof exitGame==='function')exitGame();return 'game';}var s=document.getElementById('dwServerBrowser');if(s&&!s.classList.contains('hidden')){if(typeof closeDynawaveServers==='function')closeDynawaveServers();return 'servers';}var a=document.getElementById('auth');if(a&&!a.classList.contains('hidden')){if(typeof showMenu==='function')showMenu();return 'auth';}return 'none';})()",
                value -> { if (value != null && value.contains("none")) finish(); });
        } else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        try { unregisterReceiver(updateReceiver); } catch (Exception ignored) {}
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}