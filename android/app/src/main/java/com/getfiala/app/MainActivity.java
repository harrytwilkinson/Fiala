package com.getfiala.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Pinch to enlarge (zoomEnabled in capacitor.config.ts), without Android's old + and - buttons over the page.
        getBridge().getWebView().getSettings().setDisplayZoomControls(false);
    }
}
