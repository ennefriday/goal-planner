package app.goalwren.mobile.push

import android.content.Context
import androidx.core.app.NotificationManagerCompat
import com.capacitorjs.plugins.localnotifications.LocalNotification
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager
import com.capacitorjs.plugins.localnotifications.NotificationStorage
import com.getcapacitor.CapConfig
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import org.json.JSONArray
import org.json.JSONObject

/**
 * The reminders on this phone, planned and shown. Everything goes through @capacitor/local-notifications, as if the app
 * had asked for it. It works without the app: the plugin's own LocalNotificationRestoreReceiver does the same after a
 * restart.
 *
 * All of what is called is public there, but not promised anywhere. We rely on this, read in 9.0.1:
 * - `schedule` shows one at once whose `schedule.at` has passed, and sets an alarm for any other. Null when notifications
 *   are off.
 * - `appendNotifications` keeps only what has a `schedule`. What is kept, `getPending` gives to the app.
 * - A tap gives the app `source`, the JSON that the notification was made from.
 * - `cancel` takes the ids from a call, stops their alarms and answers the call.
 *
 * packages/platform/src/plugin-source.test.ts fails when an update changes these files. PushServiceTest.kt and
 * PluginTest.kt run the real ones, and fail when they do something else.
 */
class PhoneReminders(private val context: Context) {
    private val storage = NotificationStorage(context)
    private val manager = LocalNotificationManager(storage, null, context, CapConfig.loadDefault(context))

    /** False when this phone doesn't allow notifications. */
    fun show(push: Show): Boolean {
        val notification = notificationFrom(push.toNotification())
        manager.schedule(null, listOf(notification)) ?: return false
        storage.appendNotifications(listOf(notification))
        return true
    }

    fun clear(done: List<Done>) {
        for (saved in storage.getSavedNotifications()) {
            val id = saved.id ?: continue
            val slots = (saved.extra as? JSONObject)?.optJSONArray("slots") ?: continue
            val left = slots.without(done)
            if (left.length() == slots.length()) continue
            if (left.length() == 0) remove(id) else keep(saved, left)
        }
    }

    private fun remove(id: Int) {
        manager.cancel(cancelCall(id))
        NotificationManagerCompat.from(context).cancel(id)
        // The plugin keeps those that have come. This one is over.
        storage.deleteNotification(id.toString())
    }

    /** Only the record changes. The text stays, as only the app can write it, and it does when it is next opened. */
    private fun keep(saved: LocalNotification, slots: JSONArray) {
        val json = JSONObject(saved.source ?: return)
        json.getJSONObject("extra").put("slots", slots)
        storage.appendNotifications(listOf(notificationFrom(json)))
    }
}

fun notificationFrom(json: JSONObject): LocalNotification =
    LocalNotification.buildNotificationFromJSObject(JSObject(json.toString()))

/** What the plugin would get from the app. Nobody waits for its answer. */
fun cancelCall(id: Int): PluginCall {
    val data = JSObject().put("notifications", JSArray().put(JSObject().put("id", id)))
    return object : PluginCall(null, "LocalNotifications", CALLBACK_ID_DANGLING, "cancel", data) {
        override fun resolve() = Unit
        override fun reject(msg: String?, code: String?, ex: Exception?, data: JSObject?) = Unit
    }
}
