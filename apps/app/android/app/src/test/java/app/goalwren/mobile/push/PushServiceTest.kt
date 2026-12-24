package app.goalwren.mobile.push

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationManager
import android.content.Context
import android.os.Bundle
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager
import com.capacitorjs.plugins.localnotifications.NotificationAction
import com.capacitorjs.plugins.localnotifications.NotificationStorage
import com.getcapacitor.CapConfig
import com.google.firebase.messaging.RemoteMessage
import java.time.Instant
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The service with the real reminder plugin under it, on an imitated Android. */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class PushServiceTest {
    private val context: Context = RuntimeEnvironment.getApplication()
    private val service = Robolectric.buildService(PushService::class.java).get()
    private val phone = shadowOf(context.getSystemService(NotificationManager::class.java))
    private val alarms = shadowOf(context.getSystemService(AlarmManager::class.java))
    private val kept = NotificationStorage(context)
    private val now = Instant.now().minusSeconds(30)
    private val push = SHOW + ("at" to "$now".take(19) + ".000Z") + ("id" to "5")

    @Before
    fun `someone is signed in, and the app has set its buttons`() {
        PushStore(context).follow("me", now.toEpochMilli() - 60_000)
        kept.writeActionGroup(
            mapOf("reminder" to arrayOf(NotificationAction("done", "Done", null), NotificationAction("snooze", "Snooze", null)))
        )
    }

    private fun receive(data: Map<String, String>) =
        service.onMessageReceived(RemoteMessage(Bundle().apply { data.forEach { (key, value) -> putString(key, value) } }))

    private fun clear(slots: String) = receive(mapOf("v" to "1", "kind" to "clear", "user" to "me", "slots" to slots))

    /** As the app sets one, for an hour from now. */
    private fun plan(id: Int, slots: String) {
        val at = "${Instant.now().plusSeconds(3600)}".take(19) + ".000Z"
        val one = notificationFrom((readPush(SHOW + ("id" to "$id") + ("at" to at) + ("slots" to slots)) as Show).toNotification())
        LocalNotificationManager(kept, null, context, CapConfig.loadDefault(context)).schedule(null, listOf(one))
        kept.appendNotifications(listOf(one))
    }

    private val slot = JSONObject().put("type", "habit").put("id", "a").put("day", "2027-01-02").put("time", "06:00")
    private val other = JSONObject().put("type", "evening").put("day", "2027-01-02").put("time", "20:00")

    @Test
    fun `shows a push with its channel and buttons, and a tap brings everything to the app`() {
        receive(push)
        val shown = phone.getNotification(5)
        assertEquals("Run", shown.extras.getString(Notification.EXTRA_TITLE))
        assertEquals("reminders", shown.channelId)
        assertEquals(listOf("Done", "Snooze"), shown.actions.map { it.title })
        val done = shadowOf(shown.actions[0].actionIntent).savedIntent
        assertEquals("done", done.getStringExtra(LocalNotificationManager.ACTION_INTENT_KEY))
        assertEquals("app.goalwren.mobile.MainActivity", done.component?.className)
        val given = JSONObject(done.getStringExtra(LocalNotificationManager.NOTIFICATION_OBJ_INTENT_KEY)!!)
        assertEquals(plain((readPush(push) as Show).toNotification()), plain(given))
        // The app finds it when it looks at what the phone holds.
        assertEquals(listOf(5), kept.getSavedNotifications().map { it.id })
    }

    @Test
    fun `the same one again changes nothing, also after it was answered`() {
        receive(push)
        context.getSystemService(NotificationManager::class.java).cancelAll()
        receive(push)
        assertEquals(0, phone.size())
    }

    @Test
    fun `ignores another account, and what the phone set itself`() {
        receive(push + ("user" to "someone else"))
        PushStore(context).follow("me", now.toEpochMilli())
        receive(push)
        PushStore(context).follow("me", null)
        receive(push)
        assertEquals(0, phone.size())
    }

    @Test
    fun `ignores everything once the account is forgotten`() {
        PushStore(context).forget()
        assertNull(PushStore(context).user)
        plan(7, "[$slot]")
        receive(push)
        clear("[$slot]")
        assertEquals(0, phone.size())
        assertEquals(1, alarms.scheduledAlarms.size)
    }

    @Test
    fun `takes away what is over, from the screen and from what is set`() {
        receive(push + ("slots" to "[$slot]"))
        plan(7, "[$slot]")
        plan(8, "[$other]")
        assertEquals(2, alarms.scheduledAlarms.size)
        clear("""[{"type":"habit","id":"a","day":"2027-01-02"}]""")
        assertEquals(0, phone.size())
        assertEquals(1, alarms.scheduledAlarms.size)
        assertEquals(listOf(8), kept.getSavedNotifications().map { it.id })
    }

    @Test
    fun `one about several things goes with the last of them`() {
        plan(7, "[$slot, $other]")
        clear("""[{"type":"habit","id":"a"}]""")
        assertEquals(1, alarms.scheduledAlarms.size)
        val left = (kept.getSavedNotification("7")?.extra as JSONObject).getJSONArray("slots")
        assertEquals(1, left.length())
        clear("""[{"type":"evening","day":"2027-01-02"}]""")
        assertTrue(alarms.scheduledAlarms.isEmpty())
        assertTrue(kept.getSavedNotifications().isEmpty())
    }

    @Test
    fun `shows nothing where notifications are off, and tries again when they are on`() {
        phone.setNotificationsEnabled(false)
        receive(push)
        assertEquals(0, phone.size())
        phone.setNotificationsEnabled(true)
        receive(push)
        assertEquals(1, phone.size())
    }
}
