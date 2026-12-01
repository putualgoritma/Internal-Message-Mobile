package com.ptabinternalmessagemobile

import android.app.NotificationManager
import android.content.Context
import androidx.core.app.NotificationCompat
import com.onesignal.notifications.INotificationReceivedEvent
import com.onesignal.notifications.INotificationServiceExtension
import me.leolin.shortcutbadger.ShortcutBadger

/**
 * Intercepts OneSignal push notifications natively (even when the app is
 * backgrounded on the Android Home Screen or completely killed) and updates
 * both the Android Notification badge count and OEM ShortcutBadger count.
 */
class OneSignalBadgeExtension : INotificationServiceExtension {

    override fun onNotificationReceived(event: INotificationReceivedEvent) {
        val context = event.context
        val notification = event.notification

        val additionalData = notification.additionalData
        val payloadUnread = additionalData?.let { data ->
            val raw = when {
                data.has("unread_count") -> data.optInt("unread_count", -1)
                data.has("total_chat_unread") -> data.optInt("total_chat_unread", -1)
                data.has("unread_total") -> data.optInt("unread_total", -1)
                else -> -1
            }
            if (raw >= 0) raw else null
        }

        val nextCount = payloadUnread ?: (BadgeModule.getSavedBadgeCount(context) + 1)
        BadgeModule.saveBadgeCount(context, nextCount)

        // Cancel our silent summary badge notification so Android does not sum
        // the old summary count on top of this incoming push notification.
        try {
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            manager?.cancel(BadgeModule.BADGE_NOTIFICATION_ID)
        } catch (_: Exception) {
            // Best-effort cleanup.
        }

        // Apply numeric badge count to OEM launchers (Samsung, Xiaomi, Huawei, Oppo, Nova, etc.)
        try {
            if (nextCount > 0) {
                ShortcutBadger.applyCount(context, nextCount)
            } else {
                ShortcutBadger.removeCount(context)
            }
        } catch (_: Exception) {
            // Ignore on launchers without ShortcutBadger support.
        }

        // Attach the synced badge number to the displayed OneSignal Android notification.
        notification.setExtender { builder: NotificationCompat.Builder ->
            builder
                .setNumber(nextCount)
                .setBadgeIconType(NotificationCompat.BADGE_ICON_SMALL)
        }
    }
}
