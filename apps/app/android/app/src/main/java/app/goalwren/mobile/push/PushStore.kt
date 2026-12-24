package app.goalwren.mobile.push

import android.content.Context
import androidx.core.content.edit

/** What the phone has to know about push while the app is closed. */
class PushStore(context: Context) {
    private val saved = context.getSharedPreferences("goalwren.push", Context.MODE_PRIVATE)

    /** Whose pushes are heard. Null while nobody is signed in. */
    val user: String? get() = saved.getString(USER, null)

    /** What the server planned for later than this is shown. */
    val after: Long? get() = if (saved.contains(AFTER)) saved.getLong(AFTER, 0) else null

    // Written before it returns: whoever signs out may close the app at once.
    fun follow(user: String, after: Long?) = saved.edit(commit = true) {
        putString(USER, user)
        if (after == null) remove(AFTER) else putLong(AFTER, after)
    }

    fun forget() = saved.edit(commit = true) { clear() }

    /** Firebase and the Worker can both send one twice. The user may have answered the first one already. */
    fun wasShown(push: Show): Boolean = push.mark in shown()

    fun remember(push: Show) = saved.edit(commit = true) {
        putString(SHOWN, (shown() + push.mark).takeLast(REMEMBERED).joinToString("\n"))
    }

    private fun shown(): List<String> = saved.getString(SHOWN, null)?.split("\n").orEmpty()

    private companion object {
        const val USER = "user"
        const val AFTER = "after"
        const val SHOWN = "shown"
        const val REMEMBERED = 100
    }
}
