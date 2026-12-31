package com.dynawave.game;

import android.app.Activity;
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
                String check = "(function(){var m=document.getElementById('menu'),r=document.getElementById('dwStartupRecovery');if(m){m.classList.remove('hidden');m.style.setProperty('display','block','important');m.style.setProperty('visibility','visible','important');m.style.setProperty('opacity','1','important');}var h=m?Math.round(m.getBoundingClientRect().height):0;if(m&&h>0){if(r)r.style.display='none';return 'OK: home visible, height='+h;}var b=document.body;return 'HOME NOT VISIBLE | menu='+!!m+' | height='+h+' | ready='+document.readyState+' | title='+document.title+' | body='+(b?b.innerText.slice(0,500):'NO BODY')+' | ids='+Array.from(document.querySelectorAll('[id]')).slice(0,35).map(x=>x.id).join(',');})()";
                view.evaluateJavascript(check, value -> {
                    if (value != null && !value.contains("OK: home visible")) showDiagnostic("DYNAWAVE startup diagnostics", value);
                });
                view.postDelayed(() -> view.evaluateJavascript(check, value -> {
                    if (value != null && !value.contains("OK: home visible")) showDiagnostic("DYNAWAVE delayed startup check", value);
                }), 1200);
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
        webView.loadUrl("file:///android_asset/index.html");
    }

    private void showDiagnostic(String title, String detail) {
        runOnUiThread(() -> {
            if (diagnosticView == null) return;
            diagnosticView.setText(title + "\\n" + detail);
            diagnosticView.setVisibility(TextView.VISIBLE);
        });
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
                value -> { if (value != null && value.contains("none")) finish(); });
        } else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (webView != null) { webView.loadUrl("about:blank"); webView.destroy(); webView = null; }
        super.onDestroy();
    }
}