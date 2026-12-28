package ro.denis.analizasah;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import org.json.JSONObject;

/** Aceeași interfață ca în extensie, din fișierele APK-ului, plus Stockfish ca proces nativ. */
public class Principal extends Activity {
    // domeniu rezervat de Google pentru pagini din APK: cererile nu ies niciodată pe net
    static final String GAZDA = "appassets.androidplatform.net", ADRESA = "https://" + GAZDA + "/index.html";

    private WebView web;
    private Stockfish motor;
    private String primit; // textul venit prin Share, până când pagina e gata

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fund));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Punte(), "Nativ");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !GAZDA.equals(r.getUrl().getHost()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return GAZDA.equals(r.getUrl().getHost()) ? dinApk(r.getUrl()) : null;
            }
        });
        if (b == null) ia(getIntent());
        if (b == null || web.restoreState(b) == null) web.loadUrl(ADRESA);
    }

    private WebResourceResponse dinApk(Uri u) {
        String p = u.getPath();
        try {
            InputStream f = getAssets().open("app" + p);
            return new WebResourceResponse(tip(p), "utf-8", 200, "OK", Collections.emptyMap(), f);
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Lipsa", Collections.emptyMap(), null);
        }
    }
    private static String tip(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    private void ia(Intent i) {
        if (i != null && Intent.ACTION_SEND.equals(i.getAction())) primit = i.getStringExtra(Intent.EXTRA_TEXT);
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); ia(i); daPrimit(); }
    private void daPrimit() {
        if (primit == null) return;
        cheama("primeste", primit);
        primit = null;
    }
    private void cheama(String functie, String text) {
        web.evaluateJavascript("window." + functie + "&&" + functie + "(" + JSONObject.quote(text) + ")", null);
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
    @Override protected void onDestroy() { if (motor != null) motor.opreste(); web.destroy(); super.onDestroy(); }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { // pagina spune dacă mai are unde să se întoarcă
        web.evaluateJavascript("!!(window.inapoi&&inapoi())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    /** Ce poate chema pagina: window.Nativ */
    private class Punte {
        @JavascriptInterface public void gata() { runOnUiThread(Principal.this::daPrimit); }
        @JavascriptInterface public void porneste() {
            runOnUiThread(() -> {
                if (motor != null) motor.opreste();
                motor = new Stockfish(getApplicationInfo().nativeLibraryDir + "/libstockfish.so",
                    text -> runOnUiThread(() -> { if (!isDestroyed()) cheama("dinMotor", text); }),
                    e -> runOnUiThread(() -> { if (!isDestroyed()) cheama("motorCazut", e); }));
            });
        }
        @JavascriptInterface public void trimite(String linie) { runOnUiThread(() -> { if (motor != null) motor.trimite(linie); }); }
        @JavascriptInterface public void opreste() { runOnUiThread(() -> { if (motor != null) { motor.opreste(); motor = null; } }); }
        @JavascriptInterface public void treaz(boolean da) {
            runOnUiThread(() -> {
                if (da) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }
}
