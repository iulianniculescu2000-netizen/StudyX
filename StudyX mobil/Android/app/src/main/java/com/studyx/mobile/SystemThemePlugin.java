package com.studyx.mobile;

import android.graphics.Color;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SystemTheme")
public class SystemThemePlugin extends Plugin {
    private JSObject lastInsets = new JSObject();

    @Override
    public void load() {
        lastInsets.put("top", 0);
        lastInsets.put("bottom", 0);
        lastInsets.put("left", 0);
        lastInsets.put("right", 0);

        final View root = getBridge().getWebView();
        if (root == null) return;
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            float density = v.getResources().getDisplayMetrics().density;
            if (density <= 0f) density = 1f;
            JSObject data = new JSObject();
            data.put("top", Math.round(bars.top / density));
            data.put("bottom", Math.round(bars.bottom / density));
            data.put("left", Math.round(bars.left / density));
            data.put("right", Math.round(bars.right / density));
            lastInsets = data;
            notifyListeners("insets", data);
            return windowInsets;
        });
        ViewCompat.requestApplyInsets(root);
    }

    @PluginMethod
    public void getInsets(PluginCall call) {
        call.resolve(lastInsets);
    }

    @PluginMethod
    public void setBackground(PluginCall call) {
        String colorHex = call.getString("color", "#07090f");
        getActivity().runOnUiThread(() -> {
            try {
                int c = Color.parseColor(colorHex);
                getActivity().getWindow().getDecorView().setBackgroundColor(c);
                if (getBridge().getWebView() != null) {
                    getBridge().getWebView().setBackgroundColor(c);
                }
            } catch (Exception ignored) { }
            call.resolve();
        });
    }
}
