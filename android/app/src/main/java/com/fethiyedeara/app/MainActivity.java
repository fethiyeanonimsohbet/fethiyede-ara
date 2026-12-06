package com.fethiyedeara.app;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final int BRAND_NAVY_COLOR = Color.parseColor("#011D41");

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(NotificationPermissionPlugin.class);
        super.onCreate(savedInstanceState);
        setTheme(R.style.AppTheme_NoActionBar);
        applyStatusBarAppearance();
        applyWebViewTopSafeAreaInset();
    }

    @Override
    public void onResume() {
        super.onResume();
        applyStatusBarAppearance();
    }

    @SuppressWarnings("deprecation")
    private void applyStatusBarAppearance() {
        Window window = getWindow();
        if (window == null) {
            return;
        }

        window.getDecorView().setBackgroundColor(BRAND_NAVY_COLOR);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(BRAND_NAVY_COLOR);
        }

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, window.getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
        }
    }

    private void applyWebViewTopSafeAreaInset() {
        if (getBridge() == null || getBridge().getWebView() == null) {
            return;
        }

        View webView = getBridge().getWebView();
        if (webView.getParent() instanceof View) {
            ((View) webView.getParent()).setBackgroundColor(BRAND_NAVY_COLOR);
        }

        ViewCompat.setOnApplyWindowInsetsListener(webView, (v, insets) -> {
            Insets systemBarsAndCutout = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            int topInset = Math.max(0, systemBarsAndCutout.top);

            ViewGroup.LayoutParams rawParams = v.getLayoutParams();
            if (rawParams instanceof ViewGroup.MarginLayoutParams) {
                ViewGroup.MarginLayoutParams marginParams = (ViewGroup.MarginLayoutParams) rawParams;
                if (marginParams.topMargin != topInset) {
                    marginParams.topMargin = topInset;
                    v.setLayoutParams(marginParams);
                }
            }

            // Top status bar / cutout space is now handled natively via WebView topMargin,
            // while bottom navigation bar and IME insets continue flowing untouched to WebView & AdMob.
            WindowInsetsCompat forwardedInsets = new WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.statusBars(), Insets.of(0, 0, 0, 0))
                .setInsets(WindowInsetsCompat.Type.captionBar(), Insets.of(0, 0, 0, 0))
                .setInsets(
                    WindowInsetsCompat.Type.displayCutout(),
                    Insets.of(systemBarsAndCutout.left, 0, systemBarsAndCutout.right, 0)
                )
                .setInsets(
                    WindowInsetsCompat.Type.navigationBars(),
                    Insets.of(systemBarsAndCutout.left, 0, systemBarsAndCutout.right, systemBarsAndCutout.bottom)
                )
                .build();

            return ViewCompat.onApplyWindowInsets(v, forwardedInsets);
        });

        ViewCompat.requestApplyInsets(webView);
    }
}
