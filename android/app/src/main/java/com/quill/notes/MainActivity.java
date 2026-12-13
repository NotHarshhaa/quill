package com.quill.notes;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {

    private int lastTopDp = 0;
    private int lastBottomDp = 0;
    private int lastLeftDp = 0;
    private int lastRightDp = 0;
    private int lastImeDp = 0;

    /** Name of the JS callback the native download reports progress to. */
    private static final String UPDATE_PROGRESS_CALLBACK = "window.__quillUpdateProgress";

    /** The theme that is chosen in Quill; null until the page has told. */
    private Boolean isPageDark;

    /** The text that is written once the user has chosen a place for the file. */
    private String pendingFileContent;

    private final ActivityResultLauncher<Intent> saveFileLauncher = registerForActivityResult(
        new ActivityResultContracts.StartActivityForResult(),
        result -> {
            String content = pendingFileContent;
            pendingFileContent = null;
            Intent data = result.getData();
            if (result.getResultCode() != RESULT_OK || data == null || data.getData() == null) return;
            if (content == null) {
                // Android closed the app while the file picker was open
                showMessage("The file could not be saved. Please try again.");
                return;
            }
            writeFile(data.getData(), content);
        }
    );

    /**
     * Gives the page its AndroidBridge. Capacitor loads plugins before it opens the
     * page; an interface that is added later would not exist until the next load.
     */
    @CapacitorPlugin(name = "QuillBridge")
    public static class BridgePlugin extends Plugin {
        @Override
        public void load() {
            ((MainActivity) getActivity()).setupBridgeInterface(getBridge().getWebView());
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BridgePlugin.class);
        super.onCreate(savedInstanceState);
        setupEdgeToEdge();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            updateSystemBarsAppearance();
            applyCachedSafeArea();
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        updateSystemBarsAppearance();
    }

    private void setupEdgeToEdge() {
        Window window = getWindow();
        if (window == null) return;

        // 1. Extend app layout edge-to-edge behind system bars
        WindowCompat.setDecorFitsSystemWindows(window, false);

        // 2. Make status bar and navigation bar transparent
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        // 3. Support camera cutouts (display notch & punch-hole cameras)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams layoutParams = window.getAttributes();
            layoutParams.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            window.setAttributes(layoutParams);
        }

        View decorView = window.getDecorView();
        updateSystemBarsAppearance();

        // Calculate immediate fallback safe area from resource identifier
        calculateInitialFallbackSafeArea();

        // 4. Listen for window insets (status bar, display cutout, navigation bar)
        // and dynamically inject CSS variables into the WebView so UI never overlaps camera
        ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, windowInsets) -> {
            Insets statusInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets navInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.navigationBars() | WindowInsetsCompat.Type.displayCutout()
            );
            // Keyboard (IME) insets: with edge-to-edge on API 30+ the window no longer
            // resizes natively when the keyboard opens, so expose the keyboard height
            // to the web layer instead and let the app shell shrink above it
            Insets imeInsets = windowInsets.getInsets(WindowInsetsCompat.Type.ime());

            float density = getResources().getDisplayMetrics().density;
            if (density <= 0) density = 1f;

            int topDp = (int) Math.ceil(statusInsets.top / density);
            int bottomDp = (int) Math.ceil(navInsets.bottom / density);
            int leftDp = (int) Math.ceil(statusInsets.left / density);
            int rightDp = (int) Math.ceil(statusInsets.right / density);
            int imeDp = (int) Math.ceil(imeInsets.bottom / density);

            // Ensure fallback is respected if insets reported 0
            if (topDp <= 0 && lastTopDp > 0) {
                topDp = lastTopDp;
            }

            lastTopDp = topDp;
            lastBottomDp = bottomDp;
            lastLeftDp = leftDp;
            lastRightDp = rightDp;

            applySafeAreaToWebView(topDp, bottomDp, leftDp, rightDp);
            applyKeyboardHeightToWebView(imeDp);

            return windowInsets;
        });
    }

    private void calculateInitialFallbackSafeArea() {
        try {
            int resourceId = getResources().getIdentifier("status_bar_height", "dimen", "android");
            if (resourceId > 0) {
                int statusBarPx = getResources().getDimensionPixelSize(resourceId);
                float density = getResources().getDisplayMetrics().density;
                if (density > 0) {
                    lastTopDp = (int) Math.ceil(statusBarPx / density);
                }
            }
        } catch (Exception ignored) {
            lastTopDp = 28; // standard safe fallback
        }
    }

    private void setupBridgeInterface(WebView webView) {
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void setDarkMode(boolean isDark) {
                runOnUiThread(() -> {
                    isPageDark = isDark;
                    updateSystemBarsAppearance();
                });
            }

            @JavascriptInterface
            public int getSafeAreaTop() {
                return lastTopDp;
            }

            @JavascriptInterface
            public int getSafeAreaBottom() {
                return lastBottomDp;
            }

            /** Lets the user choose where to save a text file. */
            @JavascriptInterface
            public void saveFile(String fileName, String type, String content) {
                runOnUiThread(() -> openSaveDialog(fileName, type, content));
            }

            /** Opens Android's print screen, which can also save a PDF. */
            @JavascriptInterface
            public void print(String title) {
                runOnUiThread(() -> printPage(title));
            }

            /**
             * Downloads the release APK in the background and hands it to the
             * system package installer. Progress is reported back to the web
             * layer through window.__quillUpdateProgress(percent, stage).
             */
            @JavascriptInterface
            public void downloadAndInstall(final String url, final String fileName) {
                if (url == null || url.isEmpty()) {
                    reportUpdateProgress(0, "error:missing-url");
                    return;
                }
                new Thread(new Runnable() {
                    @Override
                    public void run() {
                        File dir = new File(getCacheDir(), "updates");
                        if (!dir.exists() && !dir.mkdirs()) {
                            reportUpdateProgress(0, "error:storage");
                            return;
                        }
                        String safeName = (fileName == null || fileName.isEmpty())
                                ? "quill-update.apk"
                                : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
                        File out = new File(dir, safeName);
                        HttpURLConnection conn = null;
                        try {
                            conn = (HttpURLConnection) new URL(url).openConnection();
                            conn.setInstanceFollowRedirects(true);
                            conn.setConnectTimeout(20000);
                            conn.setReadTimeout(30000);
                            conn.setRequestProperty("User-Agent", "Quill-Updater");
                            conn.connect();

                            int code = conn.getResponseCode();
                            if (code < 200 || code >= 300) {
                                reportUpdateProgress(0, "error:http-" + code);
                                return;
                            }

                            long total = conn.getContentLength();
                            long done = 0;
                            int lastPercent = -1;

                            try (InputStream in = conn.getInputStream();
                                 FileOutputStream fos = new FileOutputStream(out)) {
                                byte[] buffer = new byte[16384];
                                int read;
                                while ((read = in.read(buffer)) != -1) {
                                    fos.write(buffer, 0, read);
                                    done += read;
                                    int percent = total > 0 ? (int) ((done * 100) / total) : -1;
                                    if (percent != lastPercent) {
                                        lastPercent = percent;
                                        reportUpdateProgress(percent, "downloading");
                                    }
                                }
                                fos.flush();
                            }

                            reportUpdateProgress(100, "ready");
                            installApk(out.getAbsolutePath());
                        } catch (Exception e) {
                            reportUpdateProgress(0, "error:" + (e.getMessage() == null ? "failed" : e.getMessage()));
                        } finally {
                            if (conn != null) conn.disconnect();
                        }
                    }
                }).start();
            }

            /** Opens the system installer for an already downloaded APK. */
            @JavascriptInterface
            public void installApk(final String path) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        installApkInternal(path);
                    }
                });
            }
        }, "AndroidBridge");

        applyCachedSafeArea();
    }

    private void openSaveDialog(String fileName, String type, String content) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(type);
        intent.putExtra(Intent.EXTRA_TITLE, fileName);
        pendingFileContent = content;
        try {
            saveFileLauncher.launch(intent);
        } catch (ActivityNotFoundException e) {
            pendingFileContent = null;
            showMessage("There is no app on this device to save files with.");
        }
    }

    private void writeFile(Uri uri, String content) {
        new Thread(() -> {
            // "wt" also clears what was in a file that is being replaced
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("No access to the chosen file");
                out.write(content.getBytes(StandardCharsets.UTF_8));
                showMessage("File saved");
            } catch (IOException | SecurityException e) {
                showMessage("The file could not be saved.");
            }
        }).start();
    }

    private void printPage(String title) {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        PrintManager printManager = (PrintManager) getSystemService(PRINT_SERVICE);
        if (webView == null || printManager == null) {
            showMessage("Printing is not available on this device.");
            return;
        }
        String name = title == null || title.isEmpty() ? "Quill" : title;
        PrintDocumentAdapter page = webView.createPrintDocumentAdapter(name);
        // The background of the WebView also fills the margins of the paper
        webView.setBackgroundColor(Color.WHITE);
        // The page keeps its printed form until the print screen is gone
        PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
            @Override
            public void onStart() {
                page.onStart();
            }

            @Override
            public void onLayout(
                PrintAttributes oldAttributes,
                PrintAttributes newAttributes,
                CancellationSignal cancellationSignal,
                LayoutResultCallback callback,
                Bundle extras
            ) {
                page.onLayout(oldAttributes, newAttributes, cancellationSignal, callback, extras);
            }

            @Override
            public void onWrite(
                PageRange[] pages,
                ParcelFileDescriptor destination,
                CancellationSignal cancellationSignal,
                WriteResultCallback callback
            ) {
                page.onWrite(pages, destination, cancellationSignal, callback);
            }

            @Override
            public void onFinish() {
                page.onFinish();
                String background = getBridge().getConfig().getBackgroundColor();
                if (background != null) webView.setBackgroundColor(Color.parseColor(background));
                webView.evaluateJavascript("window.dispatchEvent(new Event('afterprint'))", null);
            }
        };
        printManager.print(name, adapter, new PrintAttributes.Builder().build());
    }

    private void showMessage(String message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_SHORT).show());
    }


    /**
     * Launches the Android package installer for a downloaded APK. When the
     * user has not yet allowed this app to install packages, they are sent to
     * the "install unknown apps" settings screen first.
     */
    private void installApkInternal(String path) {
        if (path == null || path.isEmpty()) {
            reportUpdateProgress(0, "error:missing-file");
            return;
        }
        File apk = new File(path);
        if (!apk.exists()) {
            reportUpdateProgress(0, "error:missing-file");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && !getPackageManager().canRequestPackageInstalls()) {
            reportUpdateProgress(0, "needs-permission");
            try {
                Intent settings = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())
                );
                settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(settings);
            } catch (Exception ignored) {
                // The installer will still ask for the permission.
            }
            return;
        }

        try {
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
            reportUpdateProgress(100, "installing");
        } catch (Exception e) {
            reportUpdateProgress(0, "error:install-failed");
        }
    }

    /** Pushes download/install progress into the web layer. */
    private void reportUpdateProgress(final int percent, final String stage) {
        runOnUiThread(() -> {
            if (getBridge() == null) return;
            WebView webView = getBridge().getWebView();
            if (webView == null) return;
            String safeStage = stage == null ? "" : stage.replace("\"", "");
            String js = String.format(
                    "(function(){try{if(window.__quillUpdateProgress){window.__quillUpdateProgress(%d,\"%s\");}}catch(e){}})();",
                    percent,
                    safeStage
            );
            webView.post(() -> webView.evaluateJavascript(js, null));
        });
    }

    private void updateSystemBarsAppearance() {
        int nightModeFlags = getResources().getConfiguration().uiMode &
            Configuration.UI_MODE_NIGHT_MASK;
        boolean isDarkMode = nightModeFlags == Configuration.UI_MODE_NIGHT_YES;
        applyThemeAppearance(isPageDark != null ? isPageDark : isDarkMode);
    }

    private void applyThemeAppearance(boolean isDarkMode) {
        Window window = getWindow();
        if (window == null) return;
        View decorView = window.getDecorView();
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDarkMode);
            controller.setAppearanceLightNavigationBars(!isDarkMode);
        }
    }

    private void applyCachedSafeArea() {
        if (lastTopDp > 0 || lastBottomDp > 0) {
            applySafeAreaToWebView(lastTopDp, lastBottomDp, lastLeftDp, lastRightDp);
        }
    }

    private void applySafeAreaToWebView(int topDp, int bottomDp, int leftDp, int rightDp) {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;

        String js = String.format(
            "(function() {" +
            "  var root = document.documentElement;" +
            "  if (root) {" +
            "    root.style.setProperty('--safe-area-top', '%dpx');" +
            "    root.style.setProperty('--safe-area-bottom', '%dpx');" +
            "    root.style.setProperty('--safe-area-left', '%dpx');" +
            "    root.style.setProperty('--safe-area-right', '%dpx');" +
            "  }" +
            "})();",
            topDp, bottomDp, leftDp, rightDp
        );

        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    /**
     * Publishes the on-screen keyboard height as a CSS variable. Only API 30+:
     * under edge-to-edge the window stops resizing natively there, while on older
     * APIs adjustResize still shrinks the window (and ime() insets are unreliable),
     * so injecting the height too would shrink the layout twice.
     */
    private void applyKeyboardHeightToWebView(int imeDp) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return;
        if (imeDp == lastImeDp) return;
        lastImeDp = imeDp;

        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;

        String js = String.format(
            "(function() {" +
            "  var root = document.documentElement;" +
            "  if (root) {" +
            "    root.style.setProperty('--kb-height', '%dpx');" +
            "  }" +
            "})();",
            imeDp
        );

        webView.post(() -> webView.evaluateJavascript(js, null));
    }
}
