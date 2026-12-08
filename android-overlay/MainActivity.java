package com.previslampu.pro;

import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ArtNetPlugin.class);
        super.onCreate(savedInstanceState);
        setupWebViewMicBridge();
    }

    private void setupWebViewMicBridge() {
        try {
            if (this.bridge == null || this.bridge.getWebView() == null) return;
            WebView wv = this.bridge.getWebView();
            wv.getSettings().setMediaPlaybackRequiresUserGesture(false);
            wv.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        try {
                            request.grant(request.getResources());
                        } catch (Exception ignored) {
                            super.onPermissionRequest(request);
                        }
                    });
                }
            });
        } catch (Exception ignored) {
        }
    }

    private void keepWebViewTimersAliveIfArtNetRunning() {
        if (!ArtNetForegroundService.isRunning()) return;
        try {
            if (this.bridge != null && this.bridge.getWebView() != null) {
                WebView wv = this.bridge.getWebView();
                wv.onResume();
                wv.resumeTimers();
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        // Jaga WebView JS & Web Worker timer tetap berdetak 35Hz saat minimize agar gerakan Beam mulus
        keepWebViewTimersAliveIfArtNetRunning();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewTimersAliveIfArtNetRunning();
    }
}
