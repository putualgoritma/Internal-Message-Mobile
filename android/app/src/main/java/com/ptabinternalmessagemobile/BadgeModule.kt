package com.ptabinternalmessagemobile

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import me.leolin.shortcutbadger.ShortcutBadger

class BadgeModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val BADGE_CHANNEL_ID = "ptab_unread_badge_channel"
        private const val BADGE_CHANNEL_NAME = "Unread Messages Badge"
        const val BADGE_NOTIFICATION_ID = 90001
        private const val PREFS_NAME = "ptab_badge_prefs"
        private const val KEY_BADGE_COUNT = "badge_count"

        fun saveBadgeCount(context: Context, count: Int) {
            val safe = if (count < 0) 0 else count
            context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putInt(KEY_BADGE_COUNT, safe)
                .apply()
        }

        fun getSavedBadgeCount(context: Context): Int {
            return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getInt(KEY_BADGE_COUNT, 0)
        }
    }

    override fun getName(): String = "BadgeModule"

    private fun ensureBadgeChannel(manager: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val existing = manager.getNotificationChannel(BADGE_CHANNEL_ID)
            if (existing == null) {
                val channel = NotificationChannel(
                    BADGE_CHANNEL_ID,
                    BADGE_CHANNEL_NAME,
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Keeps the app icon unread badge synced"
                    setShowBadge(true)
                    setSound(null, null)
                    enableVibration(false)
                    enableLights(false)
                }
                manager.createNotificationChannel(channel)
            }
        }
    }

    private fun canPostNotifications(): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(
                reactApplicationContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        }
        return true
    }

    private fun buildLaunchPendingIntent(): PendingIntent? {
        val launchIntent = reactApplicationContext.packageManager
            .getLaunchIntentForPackage(reactApplicationContext.packageName)
            ?.apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP
            } ?: return null

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }
        return PendingIntent.getActivity(reactApplicationContext, 0, launchIntent, flags)
    }

    private fun cancelOtherNotifications(manager: NotificationManager) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                for (active in manager.activeNotifications) {
                    if (active.id != BADGE_NOTIFICATION_ID) {
                        if (active.tag != null) {
                            manager.cancel(active.tag, active.id)
                        } else {
                            manager.cancel(active.id)
                        }
                    }
                }
            } catch (_: Exception) {
                // Ignore if active notifications cannot be queried.
            }
        }
    }

    @ReactMethod
    fun setBadgeCount(count: Int) {
        val safeCount = if (count < 0) 0 else count
        saveBadgeCount(reactApplicationContext, safeCount)
        try {
            val manager = reactApplicationContext.getSystemService(Context.NOTIFICATION_SERVICE)
                    as? NotificationManager

            if (safeCount <= 0) {
                manager?.cancelAll()
                ShortcutBadger.removeCount(reactApplicationContext)
                return
            }

            // 1. Legacy/OEM launchers via ShortcutBadger (Samsung, Sony, Huawei, Oppo, etc.)
            try {
                ShortcutBadger.applyCount(reactApplicationContext, safeCount)
            } catch (_: Exception) {
                // Ignore if launcher does not support ShortcutBadger broadcasts.
            }

            // 2. Android 8+ (API 26+) standard Notification Badge API (Pixel Launcher, One UI, MIUI, etc.)
            if (manager != null && canPostNotifications()) {
                ensureBadgeChannel(manager)
                // Remove stale push notifications so Android does not sum them on top of safeCount.
                cancelOtherNotifications(manager)

                val messageLabel = if (safeCount == 1) {
                    "1 unread message"
                } else {
                    "$safeCount unread messages"
                }

                val builder = NotificationCompat.Builder(reactApplicationContext, BADGE_CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_stat_badge)
                    .setContentTitle(reactApplicationContext.getString(R.string.app_name))
                    .setContentText(messageLabel)
                    .setNumber(safeCount)
                    .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setOnlyAlertOnce(true)
                    .setSilent(true)
                    .setAutoCancel(false)

                buildLaunchPendingIntent()?.let { pendingIntent ->
                    builder.setContentIntent(pendingIntent)
                }

                val notification = builder.build()

                // Xiaomi MIUI requires attaching badge count to the Notification object.
                try {
                    ShortcutBadger.applyNotification(reactApplicationContext, notification, safeCount)
                } catch (_: Exception) {
                    // Ignore on non-MIUI launchers.
                }

                manager.notify(BADGE_NOTIFICATION_ID, notification)
            }
        } catch (_: Exception) {
            // Badge not supported on this launcher — fail silently.
        }
    }

    @ReactMethod
    fun clearBadgeAndNotifications() {
        saveBadgeCount(reactApplicationContext, 0)
        try {
            val manager = reactApplicationContext.getSystemService(Context.NOTIFICATION_SERVICE)
                    as? NotificationManager
            manager?.cancelAll()
            ShortcutBadger.removeCount(reactApplicationContext)
        } catch (_: Exception) {
            // Some launchers/devices may reject badge ops — ignore.
        }
    }
}
