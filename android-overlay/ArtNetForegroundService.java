package com.previslampu.pro;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * Zaskia3D v7.9.0 ArtNetForegroundService:
 * - Single thread-safe UDP socket bound to Wi-Fi network
 * - Multi-Universe Native Ring Buffer Player (U0..U3, 160 frames/universe):
 *   When Android freezes WebView JS after ~20-30s in background, this native
 *   Java thread smoothly loops the recorded Cue/FX frames at targetHz (35 Hz)
 *   indefinitely without depending on WebView timers!
 */
public class ArtNetForegroundService extends Service {
    public static final String ACTION_START = "com.previslampu.pro.ARTNET_START";
    public static final String ACTION_STOP  = "com.previslampu.pro.ARTNET_STOP";
    public static final String EXTRA_IP     = "ip";
    public static final String EXTRA_PORT   = "port";
    public static final String EXTRA_HZ     = "hz";

    private static final String CHANNEL_ID = "zaskia3d_artnet_bg";
    private static final int NOTIF_ID = 6454;

    private static final int MAX_TRACKED_UNIV = 4;
    private static final int RING_CAP = 160; // ~4.5s at 35Hz per active universe

    private static final Object SOCKET_LOCK = new Object();
    private static final Object RING_LOCK = new Object();
    private static DatagramSocket sharedSocket;
    private static volatile Network boundWifiNetwork;
    private static long lastWifiCheckMs = 0;
    private static String cachedIp;
    private static InetAddress cachedAddr;

    private static volatile boolean serviceRunning = false;
    private static volatile String targetIp = "192.168.4.1";
    private static volatile int targetPort = 6454;
    private static volatile int targetHz = 35;
    private static volatile long lastDirectSendMs = 0;
    private static volatile int bgSeq = 1;

    private static final class UniverseRing {
        int universe = -1;
        final byte[][] frames = new byte[RING_CAP][];
        int head = 0;
        int count = 0;
        long lastDirectMs = 0;
        boolean playingBg = false;
        int playPos = 0;
        int playDir = -1; // Ping-pong starts smoothly backward from newest frame so there is ZERO jump!

        void reset() {
            head = 0;
            count = 0;
            lastDirectMs = 0;
            playingBg = false;
            playPos = 0;
            playDir = -1;
            for (int i = 0; i < RING_CAP; i++) frames[i] = null;
        }

        void push(byte[] pkt, long nowMs) {
            if (playingBg) {
                // JS woke up again — keep seamless continuity and start fresh ring
                head = 0;
                count = 0;
                playingBg = false;
            }
            frames[head] = pkt;
            head = (head + 1) % RING_CAP;
            if (count < RING_CAP) count++;
            lastDirectMs = nowMs;
        }

        byte[] nextBgFrame() {
            if (count <= 0) return null;
            if (count == 1) return frames[0];
            if (!playingBg) {
                playingBg = true;
                playPos = count - 1; // Start at latest recorded frame
                playDir = -1;        // Glide smoothly backward then forward (ping-pong)
            } else {
                playPos += playDir;
                if (playPos <= 0) {
                    playPos = 0;
                    playDir = 1;
                } else if (playPos >= count - 1) {
                    playPos = count - 1;
                    playDir = -1;
                }
            }
            int oldestIdx = (count < RING_CAP) ? 0 : head;
            int idx = (oldestIdx + playPos) % RING_CAP;
            return frames[idx];
        }
    }

    private static final UniverseRing[] rings = new UniverseRing[MAX_TRACKED_UNIV];
    static {
        for (int i = 0; i < MAX_TRACKED_UNIV; i++) {
            rings[i] = new UniverseRing();
        }
    }

    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private ScheduledExecutorService scheduler;
    private ScheduledFuture<?> pulseTask;

    public static boolean isRunning() {
        return serviceRunning;
    }

    public static boolean isWifiBound() {
        return boundWifiNetwork != null;
    }

    private static Network findWifiNetwork(Context ctx) {
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return null;
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return null;
            for (Network net : cm.getAllNetworks()) {
                NetworkCapabilities caps = cm.getNetworkCapabilities(net);
                if (caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                    return net;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    public static void ensureSocketReady(Context ctx) {
        synchronized (SOCKET_LOCK) {
            long nowMs = System.currentTimeMillis();
            boolean needRebuild = (sharedSocket == null || sharedSocket.isClosed());
            Network wifiNet = boundWifiNetwork;
            if (needRebuild || (nowMs - lastWifiCheckMs) >= 1500L) {
                wifiNet = findWifiNetwork(ctx);
                lastWifiCheckMs = nowMs;
                if (!needRebuild && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    if (wifiNet != null && !wifiNet.equals(boundWifiNetwork)) {
                        needRebuild = true;
                    } else if (wifiNet == null && boundWifiNetwork != null) {
                        needRebuild = true;
                    }
                }
            }
            if (needRebuild) {
                closeSocketQuietly();
                try {
                    sharedSocket = new DatagramSocket();
                    sharedSocket.setBroadcast(true);
                    boundWifiNetwork = null;
                    if (wifiNet != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        try {
                            wifiNet.bindSocket(sharedSocket);
                            boundWifiNetwork = wifiNet;
                        } catch (Exception ignored) {
                            boundWifiNetwork = null;
                        }
                    }
                } catch (Exception ignored) {
                    sharedSocket = null;
                }
            }
        }
    }

    public static void closeSocketQuietly() {
        synchronized (SOCKET_LOCK) {
            if (sharedSocket != null) {
                try {
                    sharedSocket.close();
                } catch (Exception ignored) {
                }
                sharedSocket = null;
            }
            boundWifiNetwork = null;
            lastWifiCheckMs = 0;
            cachedAddr = null;
            cachedIp = null;
        }
    }

    private static void clearAllRings() {
        synchronized (RING_LOCK) {
            for (int i = 0; i < MAX_TRACKED_UNIV; i++) {
                rings[i].universe = -1;
                rings[i].reset();
            }
        }
    }

    private static boolean isArtNetLiveFrame(byte[] data) {
        if (data == null || data.length < 18) return false;
        return data[0] == 'A' && data[1] == 'r' && data[2] == 't' && data[3] == '-'
                && data[4] == 'N' && data[5] == 'e' && data[6] == 't' && data[7] == 0
                && data[8] == 0x00 && data[9] == 0x50
                && (data[13] & 0xff) != 0xFF;
    }

    private static int extractUniverse(byte[] data) {
        if (data == null || data.length < 16) return 0;
        return (data[14] & 0xff) | ((data[15] & 0x7f) << 8);
    }

    private static void recordLiveFrame(byte[] pkt, long nowMs) {
        int univ = extractUniverse(pkt);
        synchronized (RING_LOCK) {
            UniverseRing slot = null;
            for (int i = 0; i < MAX_TRACKED_UNIV; i++) {
                if (rings[i].universe == univ) {
                    slot = rings[i];
                    break;
                }
            }
            if (slot == null) {
                for (int i = 0; i < MAX_TRACKED_UNIV; i++) {
                    if (rings[i].universe < 0) {
                        rings[i].universe = univ;
                        slot = rings[i];
                        break;
                    }
                }
            }
            if (slot == null) {
                // Replace oldest slot if >4 distinct universes ever used
                slot = rings[0];
                for (int i = 1; i < MAX_TRACKED_UNIV; i++) {
                    if (rings[i].lastDirectMs < slot.lastDirectMs) slot = rings[i];
                }
                slot.universe = univ;
                slot.reset();
            }
            slot.push(pkt, nowMs);
        }
    }

    public static boolean sendUdpPacket(Context ctx, byte[] data, String ip, int port, boolean isDirectFromJs) throws Exception {
        if (data == null || data.length < 16) return false;
        String destIp = (ip != null && !ip.isEmpty()) ? ip : "192.168.4.1";
        int destPort = port > 0 ? port : 6454;

        byte[] copy = new byte[data.length];
        System.arraycopy(data, 0, copy, 0, data.length);

        if (isArtNetLiveFrame(copy)) {
            targetIp = destIp;
            targetPort = destPort;
            if (isDirectFromJs) {
                long nowMs = System.currentTimeMillis();
                lastDirectSendMs = nowMs;
                bgSeq = (copy[12] & 0xff);
                recordLiveFrame(copy, nowMs);
            }
        }

        synchronized (SOCKET_LOCK) {
            ensureSocketReady(ctx);
            if (sharedSocket == null) {
                throw new Exception("Socket UDP belum siap");
            }
            if (cachedAddr == null || !destIp.equals(cachedIp)) {
                cachedAddr = InetAddress.getByName(destIp);
                cachedIp = destIp;
            }
            DatagramPacket packet = new DatagramPacket(copy, copy.length, cachedAddr, destPort);
            sharedSocket.send(packet);
            return boundWifiNetwork != null;
        }
    }

    /**
     * Hentikan keep-alive background seketika, hapus ring buffer, lalu kirim sinyal Stop Resmi (0xFF) 3x
     * agar ESP32 langsung mendiamkan lampu tanpa pernah ditimpa paket live susulan.
     */
    public static void sendStopResmiBurst(Context ctx, byte[] stopData, String ip, int port) {
        serviceRunning = false;
        clearAllRings();
        if (stopData == null || stopData.length < 18) return;
        String destIp = (ip != null && !ip.isEmpty()) ? ip : targetIp;
        int destPort = port > 0 ? port : targetPort;

        synchronized (SOCKET_LOCK) {
            try {
                ensureSocketReady(ctx);
                if (sharedSocket == null) return;
                if (cachedAddr == null || !destIp.equals(cachedIp)) {
                    cachedAddr = InetAddress.getByName(destIp);
                    cachedIp = destIp;
                }
                for (int k = 0; k < 3; k++) {
                    DatagramPacket packet = new DatagramPacket(stopData, stopData.length, cachedAddr, destPort);
                    sharedSocket.send(packet);
                    if (k < 2) {
                        try { Thread.sleep(18L); } catch (InterruptedException ignored) {}
                    }
                }
            } catch (Exception ignored) {
                closeSocketQuietly();
            }
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            stopSelfSafely(startId);
            return START_NOT_STICKY;
        }

        if (intent != null) {
            String ip = intent.getStringExtra(EXTRA_IP);
            if (ip != null && !ip.isEmpty()) targetIp = ip;
            targetPort = intent.getIntExtra(EXTRA_PORT, 6454);
            targetHz = Math.max(10, Math.min(44, intent.getIntExtra(EXTRA_HZ, 35)));
        }

        Notification notif = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception e) {
            try {
                startForeground(NOTIF_ID, notif);
            } catch (Exception ignored) {
            }
        }

        acquireLocks();
        serviceRunning = true;
        startKeepAlivePulse();
        return START_STICKY;
    }

    private void acquireLocks() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Zaskia3D::ArtNetWakeLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire();
            }
        } catch (Exception ignored) {
        }

        try {
            if (wifiLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) {
                    int mode = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                            ? WifiManager.WIFI_MODE_FULL_LOW_LATENCY
                            : WifiManager.WIFI_MODE_FULL_HIGH_PERF;
                    wifiLock = wm.createWifiLock(mode, "Zaskia3D::ArtNetWifiLock");
                    wifiLock.setReferenceCounted(false);
                }
            }
            if (wifiLock != null && !wifiLock.isHeld()) {
                wifiLock.acquire();
            }
        } catch (Exception ignored) {
        }
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        } catch (Exception ignored) {
        }
        try {
            if (wifiLock != null && wifiLock.isHeld()) wifiLock.release();
        } catch (Exception ignored) {
        }
    }

    private void startKeepAlivePulse() {
        if (pulseTask != null) {
            pulseTask.cancel(false);
            pulseTask = null;
        }
        if (scheduler == null || scheduler.isShutdown()) {
            scheduler = Executors.newSingleThreadScheduledExecutor();
        }
        long periodMs = Math.max(22L, Math.round(1000.0 / targetHz));
        pulseTask = scheduler.scheduleAtFixedRate(() -> {
            if (!serviceRunning) return;
            long nowMs = System.currentTimeMillis();
            // Jika WebView JS masih aktif mengirim (<160ms lalu), biarkan JS yang memegang kendali penuh
            if ((nowMs - lastDirectSendMs) < 160L) return;

            // WebView sedang dibekukan Android -> putar ulang ring buffer frame Cue/FX secara native!
            byte[][] batch = new byte[MAX_TRACKED_UNIV][];
            int batchCount = 0;
            synchronized (RING_LOCK) {
                for (int i = 0; i < MAX_TRACKED_UNIV; i++) {
                    if (rings[i].universe >= 0 && rings[i].count > 0) {
                        byte[] f = rings[i].nextBgFrame();
                        if (f != null && f.length >= 18) {
                            batch[batchCount++] = f;
                        }
                    }
                }
            }

            for (int k = 0; k < batchCount; k++) {
                try {
                    byte[] pkt = batch[k];
                    byte[] out = new byte[pkt.length];
                    System.arraycopy(pkt, 0, out, 0, pkt.length);
                    bgSeq = (bgSeq >= 255) ? 1 : (bgSeq + 1);
                    out[12] = (byte) (bgSeq & 0xff);
                    sendUdpPacket(getApplicationContext(), out, targetIp, targetPort, false);
                } catch (Exception ignored) {
                    closeSocketQuietly();
                }
            }
        }, periodMs, periodMs, TimeUnit.MILLISECONDS);
    }

    private void stopSelfSafely(int startId) {
        serviceRunning = false;
        clearAllRings();
        if (pulseTask != null) {
            pulseTask.cancel(true);
            pulseTask = null;
        }
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        releaseLocks();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {
        }
        if (startId > 0) {
            stopSelf(startId);
        } else {
            stopSelf();
        }
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "Zaskia3D Art-Net Live",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Menjaga pengiriman sinyal Art-Net DMX512 tetap aktif saat aplikasi di-minimize.");
            ch.setSound(null, null);
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification() {
        Intent launch = new Intent(this, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(this, 0, launch, piFlags);

        Notification.Builder builder = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        int iconRes = getApplicationInfo().icon;
        if (iconRes == 0) iconRes = android.R.drawable.ic_media_play;

        builder.setContentTitle("Zaskia3D · Art-Net LIVE Aktif")
                .setContentText("DMX512 Native BG → " + targetIp + ":" + targetPort + " (" + targetHz + " Hz)")
                .setSmallIcon(iconRes)
                .setOngoing(true)
                .setContentIntent(pi);

        return builder.build();
    }

    @Override
    public void onDestroy() {
        serviceRunning = false;
        if (pulseTask != null) {
            pulseTask.cancel(true);
            pulseTask = null;
        }
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        releaseLocks();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
