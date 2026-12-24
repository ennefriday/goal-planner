package app.goalwren.mobile.push

import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val RUN = "11111111-1111-4111-8111-111111111111"
private const val AT = "2027-01-02T06:00:00.000Z"
private const val SLOT = """{"type":"habit","id":"$RUN","day":"2027-01-02","time":"06:00"}"""
private const val EVENING = """{"type":"evening","day":"2027-01-02","time":"20:00"}"""

/** As apps/worker/src/message.ts sends it. */
val SHOW = mapOf(
    "v" to "1",
    "kind" to "show",
    "user" to "me",
    "id" to "2147483647",
    "at" to AT,
    "title" to "Run",
    "body" to "It’s time.",
    "category" to "reminders",
    "buttons" to "reminder",
    "slots" to "[$SLOT]"
)

/** For comparing. The order of the keys means nothing. */
fun plain(json: Any?): Any? = when (json) {
    is JSONObject -> json.keys().asSequence().associateWith { plain(json.get(it)) }
    is JSONArray -> List(json.length()) { plain(json.get(it)) }
    else -> json
}

class PushTest {
    private fun show(vararg changes: Pair<String, String>) = readPush(SHOW + changes) as Show
    private fun clear(slots: String) = readPush(mapOf("v" to "1", "kind" to "clear", "user" to "me", "slots" to slots)) as Clear

    @Test
    fun `reads a notification`() {
        val push = show("something new" to "is ignored")
        assertEquals("me", push.user)
        assertEquals(2147483647, push.id)
        assertEquals("Run", push.title)
        assertEquals("reminder", push.buttons)
        assertEquals("", (readPush(SHOW - "body") as Show).body)
        assertNull((readPush(SHOW - "buttons") as Show).buttons)
    }

    @Test
    fun `ignores what it doesn't know, and what is badly made`() {
        val bad = listOf("v" to "2", "kind" to "party", "id" to "4294967296", "id" to "one", "at" to "soon", "slots" to "{")
        for (change in bad) assertNull("$change", readPush(SHOW + change))
        for (key in SHOW.keys - "body" - "buttons") assertNull(key, readPush(SHOW - key))
        assertNull(readPush(emptyMap()))
    }

    @Test
    fun `shows only what the phone didn't set itself`() {
        val at = 1798869600000 // the same moment as AT
        assertTrue(show().isWanted(at - 1))
        assertFalse(show().isWanted(at))
        assertFalse(show().isWanted(at + 1))
        assertFalse("The phone does all of it", show().isWanted(null))
    }

    @Test
    fun `the test from Settings always comes`() {
        val test = show("slots" to """[{"type":"test","day":"2027-01-02","time":"00:00"}]""")
        assertTrue(test.isWanted(null))
        assertTrue(test.isWanted(Long.MAX_VALUE))
    }

    @Test
    fun `one that is sent twice has one mark, and the same number later has another`() {
        assertEquals(show().mark, show("title" to "Run far").mark)
        assertFalse(show().mark == show("at" to "2027-01-03T06:00:00.000Z").mark)
    }

    @Test
    fun `is made exactly like one that the phone set itself`() {
        val made = show("at" to "2027-01-02T06:00:00Z").toNotification()
        val wanted = """{
            "id": 2147483647, "title": "Run", "body": "It’s time.", "largeBody": "It’s time.",
            "channelId": "reminders", "actionTypeId": "reminder", "isExactNotification": true,
            "extra": {"at": "$AT", "slots": [$SLOT], "exact": true, "channel": "reminders"},
            "schedule": {"at": "$AT", "allowWhileIdle": true}
        }"""
        assertEquals(plain(JSONObject(wanted)), plain(made))
        assertFalse((readPush(SHOW - "buttons") as Show).toNotification().has("actionTypeId"))
    }

    @Test
    fun `clears by what is given, and what is left out matches anything`() {
        val slots = JSONArray("[$SLOT, $EVENING]")
        fun left(done: String) = slots.without(clear("[$done]").done).toString()
        val both = slots.toString()
        val onlyEvening = JSONArray("[$EVENING]").toString()
        assertEquals(onlyEvening, left("""{"type":"habit","id":"$RUN","day":"2027-01-02"}"""))
        assertEquals(onlyEvening, left("""{"type":"habit","id":"$RUN"}"""))
        assertEquals(onlyEvening, left("""{"type":"habit","day":"2027-01-02"}"""))
        assertEquals(both, left("""{"type":"habit","id":"$RUN","day":"2027-01-03"}"""))
        assertEquals(both, left("""{"type":"routine","id":"$RUN"}"""))
        assertEquals("[]", left("""{"type":"evening","day":"2027-01-02"},{"type":"habit","id":"$RUN"}"""))
    }

    @Test
    fun `never clears everything of a type by mistake`() {
        val slots = JSONArray("[$SLOT]")
        assertEquals(1, slots.without(clear("""[{"type":"habit"}, {"id":"$RUN"}]""").done).length())
    }
}
