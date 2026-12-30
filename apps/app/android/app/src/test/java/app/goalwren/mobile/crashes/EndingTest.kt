package app.goalwren.mobile.crashes

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

private const val PRIVATE = "Mama divorce 日記"

/** The shape of Android 14's report about an app that hangs, shortened. */
private val REPORT = """
----- pid 4711 at 2026-12-30 09:00:00 -----
Cmd line: app.goalwren.mobile

DALVIK THREADS (32):
"Signal Catcher" daemon prio=10 tid=2 Runnable
  native: #00 pc 0004e8a0  /apex/com.android.art/lib/libart.so
  at not.the.Main.thread(Other.java:1)

"main" prio=5 tid=1 Blocked
  | group="main" sCount=1 ucsCount=0 flags=1 obj=0x72a3 self=0xb400
  | held mutexes=
  at app.goalwren.mobile.push.PushStore.remember(PushStore.kt:33)
  - waiting to lock <0x0b7d8e> ($PRIVATE) held by thread 21
  at $PRIVATE(Mama.java:1)
  at app.goalwren.mobile.MainActivity.onCreate(r8-map-id-0f0f:7)
  at android.os.Handler.dispatchMessage(Handler.java:106)
  at java.lang.reflect.Method.invoke(Native method)

"$PRIVATE" prio=5 tid=21 Runnable
  at app.goalwren.mobile.Never.seen(Never.kt:1)
""".trimStart()

class EndingTest {
    private fun places(of: JSONObject) = of.getJSONArray("places").let { all ->
        List(all.length()) { all.getJSONObject(it) }.map { "${it.getString("name")} ${it.getString("file")} ${it.getInt("line")}" }
    }

    @Test
    fun `an error is its kind and its places, without a word of it`() {
        val error = IllegalStateException(PRIVATE, IllegalArgumentException(PRIVATE).apply { addSuppressed(Error(PRIVATE)) })
        val kept = endingOf(error)
        assertEquals(setOf("type", "places"), kept.keys().asSequence().toSet())
        // Where it began, not what passed it on.
        assertEquals("java.lang.IllegalArgumentException", kept.getString("type"))
        assertTrue(places(kept).first(), places(kept).first().startsWith("app.goalwren.mobile.crashes.EndingTest."))
        PRIVATE.split(" ").forEach { assertFalse(it, kept.toString().contains(it)) }
    }

    @Test
    fun `an error that is its own cause comes to an end`() {
        val one = Exception(PRIVATE)
        val other = Exception(one)
        one.initCause(other)
        assertEquals("java.lang.Exception", endingOf(one).getString("type"))
    }

    @Test
    fun `a report about hanging is the calls of the main thread and nothing else`() {
        val kept = hangIn(REPORT.lineSequence())
        assertEquals("ANR", kept.getString("type"))
        assertEquals(
            listOf(
                "app.goalwren.mobile.push.PushStore.remember PushStore.kt 33",
                "app.goalwren.mobile.MainActivity.onCreate r8-map-id-0f0f 7",
                "android.os.Handler.dispatchMessage Handler.java 106"
            ),
            places(kept)
        )
        PRIVATE.split(" ").forEach { assertFalse(it, kept.toString().contains(it)) }
    }
}
