package com.previslampu.pro;

import android.Manifest;
import android.app.ActivityManager;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.hardware.input.InputManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Debug;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.WindowManager;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(
    name = "ArtNet",
    permissions = {
        @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }),
        @Permission(alias = "notifications", strings = { "android.permission.POST_NOTIFICATIONS" }),
        @Permission(alias = "storage", strings = {
            Manifest.permission.WRITE_EXTERNAL_STORAGE,
            Manifest.permission.READ_EXTERNAL_STORAGE
        })
    }
)
public class ArtNetPlugin extends Plugin implements InputManager.InputDeviceListener {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ExecutorService probeExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final Object pendingLock = new Object();
    private final Map<Integer, PendingFrame> pendingByUniv = new LinkedHashMap<>();
    private final AtomicBoolean drainingFrames = new AtomicBoolean(false);
    private volatile String lastSendError = "";
    private InputManager inputManager;
    private volatile boolean lastKbdConnected = false;

    private static final class PendingFrame {
        final byte[] data;
        final String ip;
        final int port;
        PendingFrame(byte[] data, String ip, int port) {
            this.data = data;
            this.ip = ip;
            this.port = port;
        }
    }

    private int extractUniverseKey(byte[] data) {
        if (data != null && data.length >= 16) {
            return (data[14] & 0xff) | ((data[15] & 0x7f) << 8);
        }
        return 0;
    }

    private void drainLatestFrames() {
        if (!drainingFrames.compareAndSet(false, true)) return;
        executor.execute(() -> {
            try {
                while (true) {
                    List<PendingFrame> batch;
                    synchronized (pendingLock) {
                        if (pendingByUniv.isEmpty()) break;
                        batch = new ArrayList<>(pendingByUniv.values());
                        pendingByUniv.clear();
                    }
                    for (PendingFrame frame : batch) {
                        try {
                            ArtNetForegroundService.sendUdpPacket(getContext(), frame.data, frame.ip, frame.port, true);
                            lastSendError = "";
                        } catch (Exception e) {
                            ArtNetForegroundService.closeSocketQuietly();
                            lastSendError = e.getMessage() != null ? e.getMessage() : "UDP send error";
                        }
                    }
                }
            } finally {
                drainingFrames.set(false);
                boolean more;
                synchronized (pendingLock) {
                    more = !pendingByUniv.isEmpty();
                }
                if (more) {
                    drainLatestFrames();
                }
            }
        });
    }

    private JSObject buildKeyboardStatusObj() {
        int count = 0;
        String firstName = "";
        int[] ids = InputDevice.getDeviceIds();
        if (ids != null) {
            for (int id : ids) {
                InputDevice dev = InputDevice.getDevice(id);
                if (dev == null || dev.isVirtual()) continue;
                if ((dev.getSources() & InputDevice.SOURCE_KEYBOARD) != InputDevice.SOURCE_KEYBOARD) continue;
                boolean valid = dev.getKeyboardType() == InputDevice.KEYBOARD_TYPE_ALPHABETIC;
                if (!valid) {
                    boolean[] has = dev.hasKeys(
                        KeyEvent.KEYCODE_A,
                        KeyEvent.KEYCODE_SPACE,
                        KeyEvent.KEYCODE_0,
                        KeyEvent.KEYCODE_NUMPAD_0,
                        KeyEvent.KEYCODE_NUMPAD_1
                    );
                    if (has != null) {
                        for (boolean b : has) {
                            if (b) { valid = true; break; }
                        }
                    }
                }
                if (valid) {
                    count++;
                    if (firstName.isEmpty()) {
                        String nm = dev.getName();
                        firstName = (nm != null && !nm.trim().isEmpty()) ? nm.trim() : "Keyboard Fisik";
                    }
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("native", true);
        ret.put("connected", count > 0);
        ret.put("name", firstName);
        ret.put("count", count);
        return ret;
    }

    private void emitKeyboardStateChanged() {
        JSObject st = buildKeyboardStatusObj();
        lastKbdConnected = st.optBoolean("connected", false);
        notifyListeners("keyboardStateChanged", st);
    }

    @Override
    public void onInputDeviceAdded(int deviceId) {
        emitKeyboardStateChanged();
    }

    @Override
    public void onInputDeviceRemoved(int deviceId) {
        emitKeyboardStateChanged();
    }

    @Override
    public void onInputDeviceChanged(int deviceId) {
        emitKeyboardStateChanged();
    }

    @Override
    public void load() {
        executor.execute(() -> ArtNetForegroundService.ensureSocketReady(getContext()));
        Context ctx = getContext();
        if (ctx != null) {
            inputManager = (InputManager) ctx.getSystemService(Context.INPUT_SERVICE);
            if (inputManager != null) {
                try {
                    inputManager.registerInputDeviceListener(this, new Handler(Looper.getMainLooper()));
                } catch (Exception ignored) {}
            }
        }
        lastKbdConnected = buildKeyboardStatusObj().optBoolean("connected", false);
    }

    @PluginMethod
    public void getKeyboardStatus(PluginCall call) {
        call.resolve(buildKeyboardStatusObj());
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        executor.execute(() -> {
            ArtNetForegroundService.ensureSocketReady(getContext());
            JSObject ret = new JSObject();
            ret.put("native", true);
            ret.put("wifiBound", ArtNetForegroundService.isWifiBound());
            ret.put("backgroundRunning", ArtNetForegroundService.isRunning());
            ret.put("storagePath", "Documents/Zaskia3D");
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void startBackground(PluginCall call) {
        final String ip = call.getString("ip", "192.168.4.1");
        final int port = call.getInt("port", 6454);
        final int hz = call.getInt("hz", 35);
        lastSendError = "";
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context tidak tersedia");
            return;
        }

        try {
            Intent svc = new Intent(ctx, ArtNetForegroundService.class);
            svc.setAction(ArtNetForegroundService.ACTION_START);
            svc.putExtra(ArtNetForegroundService.EXTRA_IP, ip);
            svc.putExtra(ArtNetForegroundService.EXTRA_PORT, port);
            svc.putExtra(ArtNetForegroundService.EXTRA_HZ, hz);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                ctx.startForegroundService(svc);
            } else {
                ctx.startService(svc);
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("backgroundRunning", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Gagal start background service");
        }
    }

    @PluginMethod
    public void requestNotifPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notifPermCallback");
    }

    @PermissionCallback
    private void notifPermCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopBackground(PluginCall call) {
        final String ip = call.getString("ip", "192.168.4.1");
        final int port = call.getInt("port", 6454);
        final String stopB64 = call.getString("stopPayload", "");
        final Context ctx = getContext();

        synchronized (pendingLock) {
            pendingByUniv.clear();
        }
        lastSendError = "";

        executor.execute(() -> {
            byte[] stopBytes = null;
            if (stopB64 != null && !stopB64.isEmpty()) {
                try {
                    stopBytes = Base64.decode(stopB64, Base64.DEFAULT);
                } catch (Exception ignored) {
                }
            }
            if (ctx != null) {
                ArtNetForegroundService.sendStopResmiBurst(ctx, stopBytes, ip, port);
                try {
                    Intent svc = new Intent(ctx, ArtNetForegroundService.class);
                    svc.setAction(ArtNetForegroundService.ACTION_STOP);
                    ctx.startService(svc);
                } catch (Exception ignored) {
                    try {
                        ctx.stopService(new Intent(ctx, ArtNetForegroundService.class));
                    } catch (Exception ignored2) {
                    }
                }
            }
            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("backgroundRunning", false);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void sendRaw(PluginCall call) {
        final String ip = call.getString("ip", "192.168.4.1");
        final int port = call.getInt("port", 6454);
        final String b64 = call.getString("payload");
        if (b64 == null || b64.isEmpty()) {
            call.reject("Payload kosong");
            return;
        }
        try {
            final byte[] data = Base64.decode(b64, Base64.DEFAULT);
            executor.execute(() -> {
                try {
                    ArtNetForegroundService.sendUdpPacket(getContext(), data, ip, port, false);
                } catch (Exception ignored) {
                }
            });
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "UDP raw error");
        }
    }

    private Network findWifiNetwork(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return null;
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return null;
            Network[] nets = cm.getAllNetworks();
            if (nets == null) return null;
            for (Network n : nets) {
                NetworkCapabilities caps = cm.getNetworkCapabilities(n);
                if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                    return n;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    @PluginMethod
    public void queryEsp32(PluginCall call) {
        final String ip = call.getString("ip", "192.168.4.1");
        final int port = call.getInt("port", 6454);
        final String b64 = call.getString("payload", "");
        int rawTimeout = call.getInt("timeoutMs", 450);
        final int timeoutMs = Math.max(120, Math.min(2000, rawTimeout));
        if (b64 == null || b64.isEmpty()) {
            call.reject("Payload kosong");
            return;
        }
        final byte[] reqBytes;
        try {
            reqBytes = Base64.decode(b64, Base64.DEFAULT);
        } catch (Exception e) {
            call.reject("Payload base64 tidak valid");
            return;
        }

        probeExecutor.execute(() -> {
            DatagramSocket sock = null;
            long t0 = System.currentTimeMillis();
            try {
                sock = new DatagramSocket();
                sock.setReuseAddress(true);
                sock.setSoTimeout(timeoutMs);
                boolean boundWifi = false;
                Network wifiNet = findWifiNetwork(getContext());
                if (wifiNet != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    try {
                        wifiNet.bindSocket(sock);
                        boundWifi = true;
                    } catch (Exception ignored) {
                    }
                }
                InetAddress addr = InetAddress.getByName(ip);
                DatagramPacket outPkt = new DatagramPacket(reqBytes, reqBytes.length, addr, port);
                sock.send(outPkt);

                byte[] rxBuf = new byte[256];
                DatagramPacket inPkt = new DatagramPacket(rxBuf, rxBuf.length);
                sock.receive(inPkt);
                int rLen = inPkt.getLength();
                byte[] reply = new byte[rLen];
                System.arraycopy(rxBuf, 0, reply, 0, rLen);

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("replied", true);
                ret.put("wifiBound", boundWifi);
                ret.put("rttMs", Math.max(0L, System.currentTimeMillis() - t0));
                ret.put("payload", Base64.encodeToString(reply, Base64.NO_WRAP));
                ret.put("fromIp", inPkt.getAddress() != null ? inPkt.getAddress().getHostAddress() : ip);
                call.resolve(ret);
            } catch (SocketTimeoutException te) {
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("replied", false);
                ret.put("error", "timeout");
                call.resolve(ret);
            } catch (Exception e) {
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("replied", false);
                ret.put("error", e.getMessage() != null ? e.getMessage() : "UDP query error");
                call.resolve(ret);
            } finally {
                if (sock != null) {
                    try { sock.close(); } catch (Exception ignored) {}
                }
            }
        });
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) {
            call.reject("URL tidak valid");
            return;
        }
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context tidak tersedia");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Gagal membuka browser");
        }
    }

    @PluginMethod
    public void send(PluginCall call) {
        final String ip = call.getString("ip", "192.168.4.1");
        final int port = call.getInt("port", 6454);
        final String b64 = call.getString("payload");
        if (b64 == null || b64.isEmpty()) {
            call.reject("Payload kosong");
            return;
        }

        try {
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            int uKey = extractUniverseKey(data);
            synchronized (pendingLock) {
                pendingByUniv.put(uKey, new PendingFrame(data, ip, port));
            }
            drainLatestFrames();

            JSObject ret = new JSObject();
            ret.put("ok", true);
            ret.put("wifiBound", ArtNetForegroundService.isWifiBound());
            ret.put("backgroundRunning", ArtNetForegroundService.isRunning());
            if (lastSendError != null && !lastSendError.isEmpty()) {
                ret.put("error", lastSendError);
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "UDP decode error");
        }
    }

    @PluginMethod
    public void setWakeLock(PluginCall call) {
        final boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        if (getActivity() == null) {
            call.resolve();
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                if (enabled) {
                    getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else {
                    getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        });
    }

    @PluginMethod
    public void requestMicPermission(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("microphone", call, "micPermCallback");
    }

    @PermissionCallback
    private void micPermCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", getPermissionState("microphone") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    // =========================================================================
    // APP PERMISSIONS HUB (Zaskia3D v7.9.0 — Cek & Minta Izin Tanpa Keluar App)
    // =========================================================================
    private boolean isBatteryOptimizationIgnored(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        try {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            return pm != null && pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
        } catch (Exception ignored) {
            return false;
        }
    }

    @PluginMethod
    public void checkAppPermissions(PluginCall call) {
        Context ctx = getContext();
        boolean micOk = getPermissionState("microphone") == PermissionState.GRANTED;
        boolean notifOk = Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED;
        boolean batOk = isBatteryOptimizationIgnored(ctx);
        boolean storOk = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || getPermissionState("storage") == PermissionState.GRANTED;

        JSObject ret = new JSObject();
        ret.put("native", true);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("microphone", micOk);
        ret.put("notifications", notifOk);
        ret.put("battery", batOk);
        ret.put("storage", storOk);
        ret.put("wifi", true);
        ret.put("wakelock", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestAppPermission(PluginCall call) {
        final String perm = call.getString("perm", "");
        Context ctx = getContext();
        if ("microphone".equals(perm)) {
            if (getPermissionState("microphone") == PermissionState.GRANTED) {
                JSObject ret = new JSObject();
                ret.put("granted", true);
                call.resolve(ret);
                return;
            }
            requestPermissionForAlias("microphone", call, "micPermCallback");
            return;
        }
        if ("notifications".equals(perm)) {
            if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
                JSObject ret = new JSObject();
                ret.put("granted", true);
                call.resolve(ret);
                return;
            }
            requestPermissionForAlias("notifications", call, "notifPermCallback");
            return;
        }
        if ("storage".equals(perm)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || getPermissionState("storage") == PermissionState.GRANTED) {
                JSObject ret = new JSObject();
                ret.put("granted", true);
                call.resolve(ret);
                return;
            }
            requestPermissionForAlias("storage", call, "storagePermCallback");
            return;
        }
        if ("battery".equals(perm)) {
            if (isBatteryOptimizationIgnored(ctx)) {
                JSObject ret = new JSObject();
                ret.put("granted", true);
                call.resolve(ret);
                return;
            }
            if (ctx != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                try {
                    Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    i.setData(Uri.parse("package:" + ctx.getPackageName()));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(i);
                    JSObject ret = new JSObject();
                    ret.put("granted", false);
                    ret.put("openedDialog", true);
                    call.resolve(ret);
                    return;
                } catch (Exception e) {
                    try {
                        Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                        fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        ctx.startActivity(fallback);
                        JSObject ret = new JSObject();
                        ret.put("granted", false);
                        ret.put("openedDialog", true);
                        call.resolve(ret);
                        return;
                    } catch (Exception ignored) {
                    }
                }
            }
            JSObject ret = new JSObject();
            ret.put("granted", false);
            call.resolve(ret);
            return;
        }
        call.reject("Jenis izin tidak dikenal: " + perm);
    }

    @PermissionCallback
    private void storagePermCallback(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("granted", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q || getPermissionState("storage") == PermissionState.GRANTED);
        call.resolve(ret);
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context ctx = getContext();
        if (ctx == null) {
            call.reject("Context tidak tersedia");
            return;
        }
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("ok", true);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage() != null ? e.getMessage() : "Gagal membuka Info Aplikasi");
        }
    }

    // =========================================================================
    // DEDICATED FOLDER STORAGE: Internal Storage / Documents / Zaskia3D / ...
    // =========================================================================
    private String sanitizeSubfolder(String raw) {
        if ("Preset".equalsIgnoreCase(raw)) return "Preset";
        if ("Rig".equalsIgnoreCase(raw)) return "Rig";
        if ("Denah".equalsIgnoreCase(raw)) return "Denah";
        return "Proyek";
    }

    private String sanitizeFilename(String raw) {
        if (raw == null || raw.trim().isEmpty()) return "zaskia3d_file.json";
        String clean = raw.trim().replaceAll("[^a-zA-Z0-9._\\- ]", "_");
        while (clean.startsWith(".")) clean = clean.substring(1);
        return clean.isEmpty() ? "zaskia3d_file.json" : clean;
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        final String subfolder = sanitizeSubfolder(call.getString("subfolder", "Proyek"));
        final String filename = sanitizeFilename(call.getString("filename", "zaskia3d.json"));
        final String content = call.getString("content", "");
        final boolean isBase64 = Boolean.TRUE.equals(call.getBoolean("isBase64", false));
        final String mimeType = call.getString("mimeType", "application/octet-stream");

        ioExecutor.execute(() -> {
            Context ctx = getContext();
            if (ctx == null) {
                call.reject("Context tidak tersedia");
                return;
            }
            try {
                byte[] bytes = isBase64
                        ? Base64.decode(content, Base64.DEFAULT)
                        : content.getBytes(StandardCharsets.UTF_8);

                String displayPath = "Documents/Zaskia3D/" + subfolder + "/" + filename;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    boolean isImage = (mimeType != null && mimeType.toLowerCase().startsWith("image/"));
                    String relPath = isImage
                            ? (Environment.DIRECTORY_PICTURES + "/Zaskia3D/" + subfolder + "/")
                            : (Environment.DIRECTORY_DOCUMENTS + "/Zaskia3D/" + subfolder + "/");
                    if (isImage) {
                        displayPath = "Pictures/Zaskia3D/" + subfolder + "/" + filename;
                    }
                    ContentResolver resolver = ctx.getContentResolver();
                    Uri collection = isImage
                            ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                            : MediaStore.Files.getContentUri("external");

                    try {
                        resolver.delete(
                                collection,
                                MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + "=?",
                                new String[]{ relPath, filename }
                        );
                    } catch (Exception ignored) {
                    }

                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, relPath);

                    Uri itemUri = resolver.insert(collection, values);
                    if (itemUri == null) throw new Exception("Gagal membuat file di MediaStore");
                    try (OutputStream os = resolver.openOutputStream(itemUri, "w")) {
                        if (os == null) throw new Exception("OutputStream null");
                        os.write(bytes);
                        os.flush();
                    }
                } else {
                    File baseDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
                    File targetDir = new File(baseDir, "Zaskia3D/" + subfolder);
                    if (!targetDir.exists() && !targetDir.mkdirs()) {
                        File extDir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
                        targetDir = new File(extDir, "Zaskia3D/" + subfolder);
                        targetDir.mkdirs();
                        displayPath = targetDir.getAbsolutePath() + "/" + filename;
                    }
                    File outFile = new File(targetDir, filename);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                }

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("path", displayPath);
                ret.put("filename", filename);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal menyimpan file");
            }
        });
    }

    @PluginMethod
    public void listFiles(PluginCall call) {
        final String subfolder = sanitizeSubfolder(call.getString("subfolder", "Proyek"));
        ioExecutor.execute(() -> {
            Context ctx = getContext();
            JSArray arr = new JSArray();
            if (ctx == null) {
                JSObject ret = new JSObject();
                ret.put("files", arr);
                call.resolve(ret);
                return;
            }
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    String relPath = Environment.DIRECTORY_DOCUMENTS + "/Zaskia3D/" + subfolder + "/";
                    ContentResolver resolver = ctx.getContentResolver();
                    Uri collection = MediaStore.Files.getContentUri("external");
                    String[] proj = new String[]{
                            MediaStore.MediaColumns._ID,
                            MediaStore.MediaColumns.DISPLAY_NAME,
                            MediaStore.MediaColumns.SIZE,
                            MediaStore.MediaColumns.DATE_MODIFIED
                    };
                    String sel = MediaStore.MediaColumns.RELATIVE_PATH + "=?";
                    String[] args = new String[]{ relPath };
                    try (Cursor c = resolver.query(collection, proj, sel, args, MediaStore.MediaColumns.DATE_MODIFIED + " DESC")) {
                        if (c != null) {
                            int nameCol = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME);
                            int sizeCol = c.getColumnIndex(MediaStore.MediaColumns.SIZE);
                            int modCol  = c.getColumnIndex(MediaStore.MediaColumns.DATE_MODIFIED);
                            while (c.moveToNext()) {
                                String nm = nameCol >= 0 ? c.getString(nameCol) : null;
                                if (nm == null) continue;
                                JSObject item = new JSObject();
                                item.put("name", nm);
                                item.put("size", sizeCol >= 0 ? c.getLong(sizeCol) : 0L);
                                item.put("modified", modCol >= 0 ? c.getLong(modCol) * 1000L : 0L);
                                arr.put(item);
                            }
                        }
                    }
                } else {
                    File baseDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
                    File targetDir = new File(baseDir, "Zaskia3D/" + subfolder);
                    if (!targetDir.exists()) {
                        File extDir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
                        targetDir = new File(extDir, "Zaskia3D/" + subfolder);
                    }
                    File[] files = targetDir.listFiles();
                    if (files != null) {
                        for (File f : files) {
                            if (!f.isFile()) continue;
                            JSObject item = new JSObject();
                            item.put("name", f.getName());
                            item.put("size", f.length());
                            item.put("modified", f.lastModified());
                            arr.put(item);
                        }
                    }
                }
            } catch (Exception ignored) {
            }
            JSObject ret = new JSObject();
            ret.put("files", arr);
            ret.put("folder", "Documents/Zaskia3D/" + subfolder);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void readFile(PluginCall call) {
        final String subfolder = sanitizeSubfolder(call.getString("subfolder", "Proyek"));
        final String filename = sanitizeFilename(call.getString("filename", ""));
        ioExecutor.execute(() -> {
            Context ctx = getContext();
            if (ctx == null || filename.isEmpty()) {
                call.reject("Nama file tidak valid");
                return;
            }
            try {
                byte[] data = null;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    String relPath = Environment.DIRECTORY_DOCUMENTS + "/Zaskia3D/" + subfolder + "/";
                    ContentResolver resolver = ctx.getContentResolver();
                    Uri collection = MediaStore.Files.getContentUri("external");
                    String[] proj = new String[]{ MediaStore.MediaColumns._ID };
                    String sel = MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + "=?";
                    try (Cursor c = resolver.query(collection, proj, sel, new String[]{ relPath, filename }, null)) {
                        if (c != null && c.moveToFirst()) {
                            long id = c.getLong(0);
                            Uri itemUri = ContentUris.withAppendedId(collection, id);
                            try (InputStream is = resolver.openInputStream(itemUri)) {
                                if (is != null) data = readAllBytesCompat(is);
                            }
                        }
                    }
                } else {
                    File baseDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOCUMENTS);
                    File target = new File(baseDir, "Zaskia3D/" + subfolder + "/" + filename);
                    if (!target.exists()) {
                        File extDir = ctx.getExternalFilesDir(Environment.DIRECTORY_DOCUMENTS);
                        target = new File(extDir, "Zaskia3D/" + subfolder + "/" + filename);
                    }
                    if (target.exists()) {
                        try (InputStream is = new FileInputStream(target)) {
                            data = readAllBytesCompat(is);
                        }
                    }
                }

                if (data == null) {
                    call.reject("File tidak ditemukan di Documents/Zaskia3D/" + subfolder);
                    return;
                }
                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("name", filename);
                ret.put("content", new String(data, StandardCharsets.UTF_8));
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal membaca file");
            }
        });
    }

    @PluginMethod
    public void getMemoryStats(PluginCall call) {
        ioExecutor.execute(() -> {
            try {
                Context ctx = getContext();
                if (ctx == null) {
                    call.reject("Context tidak tersedia");
                    return;
                }
                ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
                if (am == null) {
                    call.reject("ActivityManager tidak tersedia");
                    return;
                }
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                double sysTotalMb = mi.totalMem / (1024.0 * 1024.0);
                double sysAvailMb = mi.availMem / (1024.0 * 1024.0);
                double sysUsedMb = Math.max(0.0, sysTotalMb - sysAvailMb);

                double appPssMb = 0.0;
                double dalvikPssMb = 0.0;
                double nativePssMb = 0.0;
                double otherPssMb = 0.0;
                Debug.MemoryInfo[] pmi = am.getProcessMemoryInfo(new int[]{ Process.myPid() });
                if (pmi != null && pmi.length > 0 && pmi[0] != null) {
                    appPssMb = pmi[0].getTotalPss() / 1024.0;
                    dalvikPssMb = pmi[0].dalvikPss / 1024.0;
                    nativePssMb = pmi[0].nativePss / 1024.0;
                    otherPssMb = pmi[0].otherPss / 1024.0;
                }

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("appPssMb", Math.round(appPssMb * 10.0) / 10.0);
                ret.put("dalvikPssMb", Math.round(dalvikPssMb * 10.0) / 10.0);
                ret.put("nativePssMb", Math.round(nativePssMb * 10.0) / 10.0);
                ret.put("otherPssMb", Math.round(otherPssMb * 10.0) / 10.0);
                ret.put("sysTotalMb", Math.round(sysTotalMb * 10.0) / 10.0);
                ret.put("sysUsedMb", Math.round(sysUsedMb * 10.0) / 10.0);
                ret.put("sysAvailMb", Math.round(sysAvailMb * 10.0) / 10.0);
                ret.put("lowMemory", mi.lowMemory);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Gagal membaca RAM");
            }
        });
    }

    private byte[] readAllBytesCompat(InputStream is) throws Exception {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = is.read(buf)) != -1) {
            bos.write(buf, 0, n);
        }
        return bos.toByteArray();
    }

    @Override
    protected void handleOnDestroy() {
        if (inputManager != null) {
            try { inputManager.unregisterInputDeviceListener(this); } catch (Exception ignored) {}
        }
        executor.shutdownNow();
        probeExecutor.shutdownNow();
        ioExecutor.shutdownNow();
        if (!ArtNetForegroundService.isRunning()) {
            ArtNetForegroundService.closeSocketQuietly();
        }
    }
}
