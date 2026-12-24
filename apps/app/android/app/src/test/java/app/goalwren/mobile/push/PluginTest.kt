package app.goalwren.mobile.push

import com.capacitorjs.plugins.localnotifications.LocalNotification
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/** Does @capacitor/local-notifications still read our JSON as PhoneReminders.kt relies on? */
class PluginTest {
    private val push = readPush(SHOW) as Show

    @Test
    fun `the plugin reads what a push is made into`() {
        val read = notificationFrom(push.toNotification())
        assertEquals(push.id, read.id)
        assertEquals("Run", read.title)
        assertEquals("It’s time.", read.body)
        assertEquals("It’s time.", read.largeBody)
        assertEquals("reminders", read.channelId)
        assertEquals("reminder", read.actionTypeId)
        assertEquals(push.at.toEpochMilli(), read.schedule?.at?.time)
    }

    @Test
    fun `it is kept, and shown at once when its moment has passed`() {
        val past = readPush(SHOW + ("at" to "2020-01-02T06:00:00.000Z")) as Show
        val read = notificationFrom(past.toNotification())
        assertTrue(read.isScheduled())
        assertTrue(read.isTriggered())
        assertEquals(false, read.schedule?.isPerpetual())
    }

    @Test
    fun `a tap gives the app everything back`() {
        val read = notificationFrom(push.toNotification())
        assertEquals(plain(push.toNotification()), plain(JSONObject(read.source!!)))
        assertEquals("habit", (read.extra as JSONObject).getJSONArray("slots").getJSONObject(0).getString("type"))
    }

    @Test
    fun `the plugin finds the number in our call to cancel`() {
        val call = cancelCall(7)
        assertEquals(listOf(7), LocalNotification.getLocalNotificationPendingList(call))
        call.resolve() // must not look for anyone who waits
    }

    @Test
    fun `Google Analytics is not in the app`() {
        for (name in listOf("com.google.firebase.analytics.FirebaseAnalytics", "com.google.android.gms.measurement.AppMeasurement")) {
            assertThrows(name, ClassNotFoundException::class.java) { Class.forName(name) }
        }
    }
}
