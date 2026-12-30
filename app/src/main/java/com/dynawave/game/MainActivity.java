package com.dynawave.game;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.content.pm.ActivityInfo;
import android.graphics.Color;
import android.content.Intent;
import android.net.Uri;

public class MainActivity extends Activity {
    private WebView webView;
    private String pendingWaveCoreSession = null;
    private boolean pageReady = false;

    @Override protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(16, 19, 28));
        getWindow().setNavigationBarColor(Color.rgb(16, 19, 28));
        getWindow().getDecorView().setSystemUiVisibility(0);
        webView = new WebView(this);
        webView.addJavascriptInterface(new OrientationBridge(), "DYNAWAVE");
        webView.setBackgroundColor(Color.rgb(16, 19, 28));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        readWaveCoreIntent(getIntent());
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                pageReady = true;
                deliverPendingWaveCoreSession();
            }
        });
        webView.setWebChromeClient(new WebChromeClient());
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        readWaveCoreIntent(intent);
        deliverPendingWaveCoreSession();
    }

    private void readWaveCoreIntent(Intent intent) {
        if (intent == null || intent.getData() == null) return;
        Uri data = intent.getData();
        if (!"dynawave".equals(data.getScheme()) || !"wavecore-connected".equals(data.getHost())) return;
        String session = data.getQueryParameter("sessionId");
        if (session != null && session.matches("[A-Za-z0-9-]{16,80}")) pendingWaveCoreSession = session;
    }

    private void deliverPendingWaveCoreSession() {
        if (!pageReady || pendingWaveCoreSession == null || webView == null) return;
        String session = pendingWaveCoreSession;
        pendingWaveCoreSession = null;
        webView.evaluateJavascript("window.handleWaveCoreReturn && window.handleWaveCoreReturn('" + session + "')", null);
    }

    private class OrientationBridge {
        @JavascriptInterface public void setOrientation(String mode) {
            runOnUiThread(() -> setRequestedOrientation("landscape".equals(mode)
                ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT));
        }
    }

    @Override public void onBackPressed() {
        if (webView != null) {
            webView.evaluateJavascript("(function(){var g=document.getElementById('game');if(g&&g.style.display==='block'){if(typeof exitGame==='function')exitGame();return 'game';}var s=document.getElementById('dwServerBrowser');if(s&&!s.classList.contains('hidden')){if(typeof closeDynawaveServers==='function')closeDynawaveServers();return 'servers';}var a=document.getElementById('auth');if(a&&!a.classList.contains('hidden')){if(typeof showMenu==='function')showMenu();return 'auth';}return 'none';})()",
                value -> { if ("\"none\"".equals(value)) finish(); });
        } else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}