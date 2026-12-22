package it.arkamon.mobile;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;
import java.io.IOException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String BASE = "https://andreatz.github.io/Arkamon/";
    private WebView game;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        game = new WebView(this);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().equals(BASE + "index.html");
            }

            // Codice e font nell'APK. I media e il servizio QR mantengono gli URL della versione web.
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!url.toString().startsWith(BASE)) return null;
                String path = url.getPath().substring("/Arkamon/".length());
                if (path.contains("..") || path.contains("\\")) return missing();
                if (!path.equals("index.html") && !path.startsWith("assets/") &&
                        !path.startsWith("ui/arkamon-app")) return null;
                String type = path.endsWith(".js") ? "application/javascript"
                        : path.endsWith(".css") ? "text/css"
                        : path.endsWith(".woff2") ? "font/woff2"
                        : path.endsWith(".ttf") ? "font/ttf"
                        : path.endsWith(".png") ? "image/png"
                        : path.endsWith(".webmanifest") ? "application/manifest+json"
                        : path.endsWith(".mp4") ? "video/mp4" : "text/html";
                try {
                    return new WebResourceResponse(type, null, getAssets().open(path));
                } catch (IOException e) {
                    return missing();
                }
            }

            private WebResourceResponse missing() {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                        Collections.emptyMap(), null);
            }
        });
        setContentView(game);
        game.loadUrl(BASE + "index.html");
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) game.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override protected void onPause() {
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
    }

    @Override protected void onDestroy() {
        setContentView(new View(this));
        game.destroy();
        super.onDestroy();
    }
}
