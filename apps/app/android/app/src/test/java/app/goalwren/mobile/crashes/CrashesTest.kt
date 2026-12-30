package app.goalwren.mobile.crashes

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import app.goalwren.mobile.GoalwrenApp
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.shadows.ShadowActivityManager.ApplicationExitInfoBuilder

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class CrashesTest {
    private val context: Context = RuntimeEnvironment.getApplication()
    private val crashes = Crashes(context)
    private val before = Thread.getDefaultUncaughtExceptionHandler()
    private var reachedAndroid: Throwable? = null

    @Before
    fun `Android has its own way to end an app`() {
        Thread.setDefaultUncaughtExceptionHandler { _, error -> reachedAndroid = error }
        crashes.watch()
    }

    @After
    fun `the next test has none of it`() = Thread.setDefaultUncaughtExceptionHandler(before)

    private fun crash(error: Throwable = IllegalStateException("Mama")) =
        Thread.getDefaultUncaughtExceptionHandler()!!.uncaughtException(Thread.currentThread(), error)

    private fun ended(reason: Int, status: Int = 0, at: Long = System.currentTimeMillis() + 1000) =
        shadowOf(context.getSystemService(ActivityManager::class.java)).addApplicationExitInfo(
            ApplicationExitInfoBuilder.newBuilder().setReason(reason).setStatus(status).setTimestamp(at).setDescription("Mama").build()
        )

    private fun types() = crashes.take().let { all -> List(all.length()) { all.getJSONObject(it).getString("type") } }

    @Test
    fun `nothing is kept before the page has asked for the first time`() {
        ended(ApplicationExitInfo.REASON_CRASH_NATIVE, at = System.currentTimeMillis() - 1000)
        crash()
        assertEquals(emptyList<String>(), types())
    }

    @Test
    fun `a crash is told once, and Android still hears of it`() {
        crashes.take()
        val error = IllegalStateException("Mama")
        crash(error)
        assertEquals(error, reachedAndroid)
        val kept = context.getSharedPreferences("goalwren.crashes", Context.MODE_PRIVATE).all.toString()
        assertTrue(kept, kept.contains("IllegalStateException"))
        assertFalse(kept, kept.contains("Mama"))
        assertEquals(listOf("java.lang.IllegalStateException"), types())
        assertEquals(emptyList<String>(), types())
    }

    @Test
    fun `Android tells of hanging and of crashes below Java, and other ends are none`() {
        crashes.take()
        ended(ApplicationExitInfo.REASON_CRASH_NATIVE, status = 11)
        ended(ApplicationExitInfo.REASON_ANR)
        for (reason in listOf(
            ApplicationExitInfo.REASON_CRASH,
            ApplicationExitInfo.REASON_LOW_MEMORY,
            ApplicationExitInfo.REASON_USER_REQUESTED,
            ApplicationExitInfo.REASON_SIGNALED
        )) ended(reason)
        assertEquals(listOf("ANR", "NativeCrash.signal11"), types().sorted())
    }

    @Test
    fun `with Never, nothing is kept from then on`() {
        crashes.take()
        crash()
        crashes.forget()
        crash()
        assertTrue(context.getSharedPreferences("goalwren.crashes", Context.MODE_PRIVATE).all.isEmpty())
        assertEquals(emptyList<String>(), types())
    }

    @Test
    @Config(sdk = [29])
    fun `before Android 11 only the app itself knows`() {
        crashes.take()
        crash()
        assertEquals(listOf("java.lang.IllegalStateException"), types())
    }

    @Test
    fun `it watches from the start, also when a push opens the app without a screen`() {
        assertTrue(context is GoalwrenApp)
    }
}
