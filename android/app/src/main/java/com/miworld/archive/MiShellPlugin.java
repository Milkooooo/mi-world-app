package com.miworld.archive;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.drawable.Drawable;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.animation.PathInterpolator;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import androidx.core.graphics.ColorUtils;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * 外壳专用的原生小插件。
 *
 * 1. 系统栏上色：Android 15 起应用一律全屏绘制，状态栏插件的“设背景色”不再生效；
 *    Capacitor 的 SystemBars 会把网页让到系统栏之外，让出来的两条显示的是窗口根视图的底色，所以直接给根视图上色。
 *    换日夜主题时网页里有一圈光漫开，这两条在网页外面，由这里画同一个圆接上，看着才是整块屏幕在变。
 * 2. 安装包更新：下载新安装包 → 校验 SHA-256、包名、版本号、签名 → 调起系统安装界面。
 *    签名必须和手机上这个一样，否则直接拦下（系统本身也会拒绝，这里提前拦并给出看得懂的提示）。
 * 3. 震动反馈：界面说一声要哪种手感，用系统调校好的效果去震。
 */
@CapacitorPlugin(name = "MiShell")
public class MiShellPlugin extends Plugin {

    private static final String APK_DIR = "apk";
    private static final String APK_NAME = "mi-world-update.apk";

    private Integer barColor = null;
    private boolean lightBars = false;
    private ValueAnimator wash = null;
    private final AtomicBoolean busy = new AtomicBoolean(false);

    @Override
    public void load() {
        super.load();
        // 已经装上的旧安装包没用了，顺手清掉
        new Thread(
            () -> {
                try {
                    File f = apkFile();
                    if (!f.exists()) return;
                    PackageInfo a = archiveInfo(f);
                    if (a == null || PackageInfoCompat.getLongVersionCode(a) <= selfCode()) f.delete();
                } catch (Exception ignored) {
                    // 清不掉也不影响使用
                }
            },
            "mi-apk-clean"
        ).start();
    }

    /* ---------------- 系统栏上色 ---------------- */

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
        final boolean lit = light != null ? light : ColorUtils.calculateLuminance(color) > 0.5;
        // 从哪儿漫开：都按网页宽高的几分之几给，这边再换算成屏幕上的像素
        final JSObject from = call.getObject("wash", null);
        getBridge().executeOnMainThread(() -> {
            Integer was = barColor;
            barColor = color;
            lightBars = lit;
            if (from == null || was == null || was == color || !washBars(was, color, from)) applyBars();
            call.resolve();
        });
    }

    /** 新颜色从手指点的地方漫开，圆心、大小、快慢都和网页里那一圈一样 */
    private boolean washBars(int was, int color, JSObject from) {
        View web = getBridge().getWebView();
        if (getActivity() == null || web == null || web.getWidth() == 0) return false;
        final Window window = getActivity().getWindow();
        final View decor = window.getDecorView();
        final int[] at = new int[2];
        web.getLocationInWindow(at);
        final float x = at[0] + (float) from.optDouble("x", 0.5) * web.getWidth();
        final float y = at[1] + (float) from.optDouble("y", 0) * web.getHeight();
        final float full = (float) from.optDouble("r", 2) * web.getWidth();
        final long ms = Math.max(0, Math.min(2000, from.optLong("ms", 620)));
        // 圆漫过状态栏（手势条）一多半时，上面的图标才跟着换深浅
        final float top = (float) Math.hypot(x - decor.getWidth() / 2f, y - at[1] / 2f);
        final float foot = (float) Math.hypot(x - decor.getWidth() / 2f, y - decor.getHeight());
        final WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decor);
        if (wash != null) wash.cancel();
        final Wash paint = new Wash(was, color, x, y);
        decor.setBackground(paint);
        final ValueAnimator a = ValueAnimator.ofFloat(0, full);
        a.setDuration(ms);
        a.setInterpolator(new PathInterpolator(.45f, .05f, .3f, 1f));
        a.addUpdateListener(v -> {
            float r = (float) v.getAnimatedValue();
            paint.grow(r);
            if (r >= top) controller.setAppearanceLightStatusBars(lightBars);
            if (r >= foot) controller.setAppearanceLightNavigationBars(lightBars);
        });
        a.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                if (wash != a) return;
                wash = null;
                applyBars();
            }
        });
        wash = a;
        a.start();
        return true;
    }

    /** 底下是旧颜色，上面一个越来越大的圆是新颜色 */
    private static final class Wash extends Drawable {

        private final Paint old = new Paint();
        private final Paint fresh = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float x;
        private final float y;
        private float r = 0;

        Wash(int from, int to, float x, float y) {
            old.setColor(from);
            fresh.setColor(to);
            this.x = x;
            this.y = y;
        }

        void grow(float radius) {
            r = radius;
            invalidateSelf();
        }

        @Override
        public void draw(Canvas canvas) {
            canvas.drawPaint(old);
            if (r > 0) canvas.drawCircle(x, y, r, fresh);
        }

        @Override
        public void setAlpha(int alpha) {}

        @Override
        public void setColorFilter(ColorFilter filter) {}

        @Override
        @SuppressWarnings("deprecation")
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }
    }

    private void applyBars() {
        if (barColor == null || getActivity() == null) return;
        if (wash != null) {
            ValueAnimator a = wash;
            wash = null;
            a.cancel();
        }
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
        decor.post(() -> decor.post(this::applyBars));
    }

    /* ---------------- 震动反馈 ---------------- */

    /**
     * 五种手感：tick 极轻一格、tap 轻轻一下、thud 沉一点、done 办成了（两下）、nope 没成。
     * 优先用系统调校好的手感（安卓 10 起），老系统按时长和力度凑。用“触感”这个名义去震，
     * 所以手机系统里把触感反馈整个关掉的人，这里也不会震。
     */
    @PluginMethod
    public void haptic(PluginCall call) {
        Vibrator v = vibrator();
        if (v == null || !v.hasVibrator()) {
            call.resolve();
            return;
        }
        VibrationEffect effect = effectOf(v, call.getString("kind", "tap"));
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                v.vibrate(effect, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_TOUCH));
            } else {
                v.vibrate(effect, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION).build());
            }
        } catch (RuntimeException ignored) {
            // 个别手机会拦，震不了就算了
        }
        call.resolve();
    }

    private Vibrator vibrator() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager m = getContext().getSystemService(VibratorManager.class);
            return m == null ? null : m.getDefaultVibrator();
        }
        return getContext().getSystemService(Vibrator.class);
    }

    private static VibrationEffect effectOf(Vibrator v, String kind) {
        if ("done".equals(kind)) {
            // 一轻一重，像“咔哒”合上
            return v.hasAmplitudeControl()
                ? VibrationEffect.createWaveform(new long[] { 0, 12, 78, 20 }, new int[] { 0, 90, 0, 190 }, -1)
                : VibrationEffect.createWaveform(new long[] { 0, 12, 78, 20 }, -1);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            switch (kind) {
                case "tick":
                    return VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK);
                case "thud":
                    return VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK);
                case "nope":
                    return VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK);
                default:
                    return VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK);
            }
        }
        boolean fine = v.hasAmplitudeControl();
        switch (kind) {
            case "tick":
                return VibrationEffect.createOneShot(8, fine ? 60 : VibrationEffect.DEFAULT_AMPLITUDE);
            case "thud":
                return VibrationEffect.createOneShot(26, fine ? 220 : VibrationEffect.DEFAULT_AMPLITUDE);
            case "nope":
                return VibrationEffect.createWaveform(new long[] { 0, 22, 60, 22 }, -1);
            default:
                return VibrationEffect.createOneShot(14, fine ? 130 : VibrationEffect.DEFAULT_AMPLITUDE);
        }
    }

    /* ---------------- 安装包更新 ---------------- */

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageInfo self = selfInfo(0);
            JSObject ret = new JSObject();
            ret.put("versionName", self.versionName);
            ret.put("versionCode", PackageInfoCompat.getLongVersionCode(self));
            ret.put("canInstall", canInstall());
            ret.put("sdk", Build.VERSION.SDK_INT);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("读不到 App 信息：" + e.getMessage());
        }
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        final String url = call.getString("url", "");
        final String sha = call.getString("sha256", "").toLowerCase(Locale.ROOT);
        if (url == null || !url.startsWith("https://") || !sha.matches("[0-9a-f]{64}")) {
            call.reject("下载地址或校验值不对");
            return;
        }
        if (!busy.compareAndSet(false, true)) {
            call.reject("已经在下载了，稍等一下");
            return;
        }
        new Thread(
            () -> {
                try {
                    File f = apkFile();
                    if (!(f.exists() && sha.equals(sha256(f)))) download(url, sha, f);
                    checkArchive(f);
                    getBridge().executeOnMainThread(() -> {
                        try {
                            launchInstaller(call, f);
                        } catch (Exception e) {
                            call.reject("打不开系统安装界面：" + e.getMessage());
                        }
                    });
                } catch (Exception e) {
                    call.reject(e.getMessage() != null ? e.getMessage() : e.toString());
                } finally {
                    busy.set(false);
                }
            },
            "mi-apk-download"
        ).start();
    }

    private void launchInstaller(PluginCall call, File f) {
        JSObject ret = new JSObject();
        if (!canInstall()) {
            // 第一次：先去系统设置里允许“米の世界”安装应用，回来后网页那边会自动再调一次
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(i);
            ret.put("status", "need-permission");
            call.resolve(ret);
            return;
        }
        Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(i);
        ret.put("status", "installing");
        call.resolve(ret);
    }

    private boolean canInstall() {
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void download(String url, String sha, File target) throws Exception {
        File dir = target.getParentFile();
        if (dir != null && !dir.exists() && !dir.mkdirs()) throw new IOException("手机存储不可写，没法保存安装包");
        File part = new File(dir, APK_NAME + ".part");
        HttpURLConnection conn = (HttpURLConnection) URI.create(url).toURL().openConnection();
        conn.setConnectTimeout(20000);
        conn.setReadTimeout(60000);
        conn.setInstanceFollowRedirects(true);
        try {
            int status = conn.getResponseCode();
            if (status != 200) throw new IOException("下载失败（" + status + "）");
            long total = conn.getContentLengthLong();
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] buf = new byte[64 * 1024];
                long loaded = 0;
                long lastEmit = 0;
                int n;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                    md.update(buf, 0, n);
                    loaded += n;
                    long now = System.currentTimeMillis();
                    if (now - lastEmit > 250) {
                        lastEmit = now;
                        emitProgress(loaded, total);
                    }
                }
                emitProgress(loaded, total);
            }
            if (!sha.equals(toHex(md.digest()))) {
                part.delete();
                throw new IOException("下载的安装包校验不通过，可能没下完整，请重试");
            }
            if (target.exists() && !target.delete()) throw new IOException("旧的安装包删不掉");
            if (!part.renameTo(target)) throw new IOException("安装包保存失败");
        } finally {
            conn.disconnect();
        }
    }

    private void emitProgress(long loaded, long total) {
        JSObject d = new JSObject();
        d.put("loaded", loaded);
        d.put("total", total);
        notifyListeners("apkProgress", d);
    }

    private void checkArchive(File f) throws Exception {
        PackageInfo a = archiveInfo(f);
        if (a == null) throw new IOException("下载的安装包打不开");
        if (!getContext().getPackageName().equals(a.packageName)) throw new IOException("这个安装包不是米の世界的，已拦下");
        if (PackageInfoCompat.getLongVersionCode(a) <= selfCode()) throw new IOException("手机上已经是这个版本或更新的版本了");
        Set<String> theirs = signers(a);
        Set<String> ours = signers(selfInfo(sigFlag()));
        if (!theirs.isEmpty() && !ours.isEmpty()) {
            theirs.retainAll(ours);
            if (theirs.isEmpty()) {
                f.delete();
                throw new IOException("安装包的签名和手机上这个不一样，已拦下");
            }
        }
    }

    @SuppressWarnings("deprecation")
    private static int sigFlag() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private PackageInfo archiveInfo(File f) {
        return getContext().getPackageManager().getPackageArchiveInfo(f.getPath(), sigFlag());
    }

    @SuppressWarnings("deprecation")
    private PackageInfo selfInfo(int flags) throws PackageManager.NameNotFoundException {
        return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), flags);
    }

    private long selfCode() throws PackageManager.NameNotFoundException {
        return PackageInfoCompat.getLongVersionCode(selfInfo(0));
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signers(PackageInfo p) {
        Set<String> out = new HashSet<>();
        Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            if (p.signingInfo != null) {
                sigs = p.signingInfo.hasMultipleSigners() ? p.signingInfo.getApkContentsSigners() : p.signingInfo.getSigningCertificateHistory();
            }
        } else {
            sigs = p.signatures;
        }
        if (sigs != null) for (Signature s : sigs) out.add(s.toCharsString());
        return out;
    }

    private File apkFile() {
        return new File(new File(getContext().getCacheDir(), APK_DIR), APK_NAME);
    }

    private static String sha256(File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) {
            byte[] b = new byte[64 * 1024];
            int n;
            while ((n = in.read(b)) != -1) md.update(b, 0, n);
        }
        return toHex(md.digest());
    }

    private static String toHex(byte[] d) {
        StringBuilder sb = new StringBuilder();
        for (byte x : d) sb.append(String.format(Locale.ROOT, "%02x", x));
        return sb.toString();
    }
}
