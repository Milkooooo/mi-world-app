package com.miworld.archive;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.Window;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 外壳专用的小插件：把状态栏、手势条背后那两条刷成当前主题色，并切换图标深浅。
 *
 * Android 15 起应用一律全屏绘制，状态栏插件的“设背景色”不再生效；
 * Capacitor 的 SystemBars 会把网页让到系统栏之外，让出来的那两条显示的是窗口根视图的底色，
 * 所以这里直接给根视图上色。
 */
@CapacitorPlugin(name = "MiShell")
public class MiShellPlugin extends Plugin {

    private Integer barColor = null;
    private boolean lightBars = false;

    @PluginMethod
    public void setBarsColor(PluginCall call) {
        String hex = call.getString("color", "");
        final int color;
        try {
            color = Color.parseColor(hex);
        } catch (IllegalArgumentException e) {
            call.reject("颜色格式不对：" + hex);
            return;
        }
        Boolean light = call.getBoolean("light", null);
        barColor = color;
        lightBars = light != null ? light : ColorUtils.calculateLuminance(color) > 0.5;
        getBridge().executeOnMainThread(() -> {
            apply();
            call.resolve();
        });
    }

    private void apply() {
        if (barColor == null || getActivity() == null) return;
        Window window = getActivity().getWindow();
        View decor = window.getDecorView();
        decor.setBackgroundColor(barColor);
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        controller.setAppearanceLightStatusBars(lightBars);
        controller.setAppearanceLightNavigationBars(lightBars);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            // 三键导航时系统默认会叠一层半透明遮罩，关掉它，颜色才和界面对得上
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
    }

    @Override
    protected void handleOnConfigurationChanged(Configuration newConfig) {
        super.handleOnConfigurationChanged(newConfig);
        // 旋转、切换系统深浅色时，SystemBars 会把底色重置成主题默认色（也是 post 到下一帧），
        // 这里多等一帧再刷回来，保证排在它后面。
        if (getActivity() == null) return;
        View decor = getActivity().getWindow().getDecorView();
        decor.post(() -> decor.post(this::apply));
    }
}
