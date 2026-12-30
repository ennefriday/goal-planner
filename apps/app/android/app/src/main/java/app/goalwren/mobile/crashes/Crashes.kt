package app.goalwren.mobile.crashes

import android.app.ActivityManager
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.core.content.edit
import org.json.JSONArray
import org.json.JSONObject

/**
 * How the app ended, for the question at the next start. It keeps nothing until the page has asked for the first time, which
 * it only does while there are crash reports and the user hasn't chosen "Never".
 */
class Crashes(private val context: Context) {
    private val saved = context.getSharedPreferences("goalwren.crashes", Context.MODE_PRIVATE)

    /** Notes an error that nobody caught, and then lets Android go on as always. */
    fun watch() {
        val before = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            runCatching { note(error) }
            before?.uncaughtException(thread, error)
        }
    }

    private fun note(error: Throwable) {
        if (!saved.contains(SEEN)) return
        // Written before it returns: the app is gone a moment later.
        saved.edit(commit = true) { putString(LAST, endingOf(error).toString()) }
    }

    /** What happened since the last call. */
    fun take(): JSONArray {
        val now = System.currentTimeMillis()
        val since = saved.getLong(SEEN, now)
        val last = saved.getString(LAST, null)?.let { runCatching { JSONObject(it) }.getOrNull() }
        val told = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) toldByAndroid(since) else emptyList()
        saved.edit {
            putLong(SEEN, now)
            remove(LAST)
        }
        return JSONArray(listOfNotNull(last) + told)
    }

    fun forget() = saved.edit { clear() }

    /** The ends that the app itself can't notice. A Java error isn't among them: `watch` knows more about it. */
    @RequiresApi(Build.VERSION_CODES.R)
    private fun toldByAndroid(since: Long): List<JSONObject> = context.getSystemService(ActivityManager::class.java)
        .getHistoricalProcessExitReasons(null, 0, MOST)
        .filter { it.timestamp > since }
        .mapNotNull {
            when (it.reason) {
                ApplicationExitInfo.REASON_ANR -> hang(it)
                ApplicationExitInfo.REASON_CRASH_NATIVE -> signalEnding(it.status)
                else -> null
            }
        }

    @RequiresApi(Build.VERSION_CODES.R)
    private fun hang(end: ApplicationExitInfo): JSONObject = runCatching {
        end.traceInputStream?.bufferedReader()?.useLines(::hangIn)
    }.getOrNull() ?: hangIn(emptySequence())

    private companion object {
        const val SEEN = "seen"
        const val LAST = "last"
        const val MOST = 8
    }
}
