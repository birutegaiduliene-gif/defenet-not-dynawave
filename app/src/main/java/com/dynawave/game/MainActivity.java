package com.dynawave.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import org.json.JSONObject;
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
    private static final String GAME_URL = "https://cdn.jsdelivr.net/gh/birutegaiduliene-gif/defenet-not-dynawave@main/app/src/main/assets/index.html";
    private static final String GAME_BASE = "https://cdn.jsdelivr.net/gh/birutegaiduliene-gif/defenet-not-dynawave@main/app/src/main/assets/";
    private static final String PUBLIC_MANIFEST = "https://raw.githubusercontent.com/birutegaiduliene-gif/defenet-not-dynawave/main/updates/public/manifest.json";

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
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);

        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (url == null || !(url.startsWith("file:///android_asset/index.html") || url.startsWith(GAME_BASE))) return;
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
        loadCachedOrBundledGame();
        checkForPublicUpdate(false);
    }


    private void loadCachedOrBundledGame() {
        java.io.File cache = new java.io.File(getFilesDir(), "dynawave-game.html");
        if (cache.isFile() && cache.length() > 5000) {
            try {
                byte[] bytes = java.nio.file.Files.readAllBytes(cache.toPath());
                String html = new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
                webView.loadDataWithBaseURL(GAME_BASE, html, "text/html", "UTF-8", null);
                return;
            } catch (Exception ignored) {}
        }
        webView.loadUrl("file:///android_asset/index.html");
    }

    // The Android shell stays installed. Only the HTML game is refreshed from the public repo.
    private void checkForPublicUpdate(boolean manual) {
        new Thread(() -> {
            java.net.HttpURLConnection connection = null;
            try {
                String manifestUrl = PUBLIC_MANIFEST + "?t=" + System.currentTimeMillis();
                connection = (java.net.HttpURLConnection) new java.net.URL(manifestUrl).openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(15000);
                String manifestText = readResponse(connection);
                connection.disconnect();
                connection = null;
                JSONObject manifest = new JSONObject(manifestText);
                if (!"public".equals(manifest.optString("channel", "public"))) {
                    if (manual) notifyUpdateCheck("No public game update is available.");
                    return;
                }
                String gameUrl = manifest.optString("gameUrl", GAME_URL);
                if (!gameUrl.startsWith("https://cdn.jsdelivr.net/gh/")) {
                    throw new Exception("Invalid public game update URL");
                }
                connection = (java.net.HttpURLConnection) new java.net.URL(gameUrl + "?t=" + System.currentTimeMillis()).openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(20000);
                notifyUpdateProgress(0, "Downloading game update…", true);
                String html = readResponseWithProgress(connection);
                if (html.length() < 5000 || !html.toLowerCase().contains("<html")) {
                    throw new Exception("Downloaded game file is incomplete");
                }
                notifyUpdateProgress(100, "Applying game update…", true);
                java.io.File cache = new java.io.File(getFilesDir(), "dynawave-game.html");
                try (java.io.FileOutputStream out = new java.io.FileOutputStream(cache)) {
                    out.write(html.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                }
                final String updatedHtml = html;
                final String gameVersion = manifest.optString("gameVersion", "latest");
                runOnUiThread(() -> {
                    if (webView != null) {
                        webView.loadDataWithBaseURL(GAME_BASE, updatedHtml, "text/html", "UTF-8", null);
                        notifyUpdateProgress(100, "Game updated · APK unchanged", true);
                        webView.postDelayed(() -> notifyUpdateProgress(100, "", false), 1800);
                        if (manual) notifyUpdateCheck("Game updated to " + gameVersion + ". APK unchanged.");
                    }
                });
            } catch (Exception e) {
                notifyUpdateProgress(0, "Update failed · installed game unchanged", true);
                webView.postDelayed(() -> notifyUpdateProgress(0, "", false), 2600);
                if (manual) notifyUpdateCheck("Game update failed. Your installed game is unchanged.");
                // The bundled game remains available offline.
            } finally {
                if (connection != null) connection.disconnect();
            }
        }).start();
    }

    private String readResponse(java.net.HttpURLConnection connection) throws Exception {
        try (java.io.InputStream in = connection.getInputStream();
             java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            return out.toString("UTF-8");
        }
    }

    private String readResponseWithProgress(java.net.HttpURLConnection connection) throws Exception {
        int total = connection.getContentLength();
        int received = 0;
        int lastPercent = -1;
        try (java.io.InputStream in = connection.getInputStream();
             java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) {
                out.write(buffer, 0, count);
                received += count;
                if (total > 0) {
                    int percent = Math.min(99, (int) ((received * 100L) / total));
                    if (percent != lastPercent) {
                        lastPercent = percent;
                        notifyUpdateProgress(percent, "Downloading game update…", true);
                    }
                } else {
                    notifyUpdateProgress(0, "Downloading game update…", true);
                }
            }
            return out.toString("UTF-8");
        }
    }

    private void notifyUpdateProgress(int percent, String label, boolean visible) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String script = "if(window.dwNativeUpdateProgress)window.dwNativeUpdateProgress("
                + percent + "," + JSONObject.quote(label) + "," + visible + ")";
            webView.evaluateJavascript(script, null);
        });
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
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}