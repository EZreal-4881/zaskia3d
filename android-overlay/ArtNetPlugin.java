package com.previslampu.pro;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Build;
import android.util.Base64;
import android.view.WindowManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ArtNet")
public class ArtNetPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private DatagramSocket socket;
    private Network boundWifiNetwork;
    private String cachedIp;
    private InetAddress cachedAddr;

    @Override
    public void load() {
        executor.execute(this::ensureSocketReady);
    }

    private Network findWifiNetwork() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return null;
        }
        try {
            Context ctx = getContext();
            if (ctx == null) return null;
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

    private void ensureSocketReady() {
        Network wifiNet = findWifiNetwork();
        boolean needRebuild = (socket == null || socket.isClosed());
        if (!needRebuild && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (wifiNet != null && !wifiNet.equals(boundWifiNetwork)) {
                needRebuild = true;
            }
        }

        if (needRebuild) {
            closeSocketQuietly();
            try {
                socket = new DatagramSocket();
                socket.setBroadcast(true);
                boundWifiNetwork = null;
                if (wifiNet != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    try {
                        wifiNet.bindSocket(socket);
                        boundWifiNetwork = wifiNet;
                    } catch (Exception ignored) {
                        boundWifiNetwork = null;
                    }
                }
            } catch (Exception ignored) {
                socket = null;
            }
        }
    }

    private void closeSocketQuietly() {
        if (socket != null) {
            try {
                socket.close();
            } catch (Exception ignored) {
            }
            socket = null;
        }
        boundWifiNetwork = null;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        executor.execute(() -> {
            ensureSocketReady();
            JSObject ret = new JSObject();
            ret.put("native", true);
            ret.put("wifiBound", boundWifiNetwork != null);
            call.resolve(ret);
        });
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

        executor.execute(() -> {
            try {
                ensureSocketReady();
                if (socket == null) {
                    call.reject("Socket UDP belum siap");
                    return;
                }
                if (cachedAddr == null || !ip.equals(cachedIp)) {
                    cachedAddr = InetAddress.getByName(ip);
                    cachedIp = ip;
                }
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                DatagramPacket packet = new DatagramPacket(data, data.length, cachedAddr, port);
                socket.send(packet);

                JSObject ret = new JSObject();
                ret.put("ok", true);
                ret.put("wifiBound", boundWifiNetwork != null);
                call.resolve(ret);
            } catch (Exception e) {
                closeSocketQuietly();
                cachedAddr = null;
                call.reject(e.getMessage() != null ? e.getMessage() : "UDP send error");
            }
        });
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

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        closeSocketQuietly();
    }
}
