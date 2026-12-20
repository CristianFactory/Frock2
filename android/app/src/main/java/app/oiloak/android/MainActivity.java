package app.oiloak.android;

import android.os.Bundle;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        lockWebViewTextZoom();
    }

    @Override
    public void onResume() {
        super.onResume();
        lockWebViewTextZoom();
    }

    private void lockWebViewTextZoom() {
        Bridge bridge = getBridge();
        if (bridge == null) {
            return;
        }
        WebView webView = bridge.getWebView();
        if (webView == null) {
            return;
        }
        WebSettings settings = webView.getSettings();
        if (settings != null && settings.getTextZoom() != 100) {
            settings.setTextZoom(100);
        }
    }
}
