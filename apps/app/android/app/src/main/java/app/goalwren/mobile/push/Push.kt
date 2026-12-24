package app.goalwren.mobile.push

import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import org.json.JSONArray
import org.json.JSONObject

/*
 * What a push holds and means. The format is in apps/worker/README.md. Nothing in this file needs Android, so all of it
 * is tested without a phone.
 */

sealed interface Push {
    val user: String
}

class Show(
    override val user: String,
    val id: Int,
    val at: Instant,
    val title: String,
    val body: String,
    val category: String,
    val buttons: String?,
    val slots: JSONArray
) : Push {
    /** The test in Settings. It has nothing to do with the plan, so it always comes. */
    private val isTest = slots.length() == 1 && slots.getJSONObject(0).optString("type") == "test"

    /** What was planned for `after` or earlier, the phone set by itself. Null: it does all of it. */
    fun isWanted(after: Long?): Boolean = isTest || (after != null && at.toEpochMilli() > after)

    /** The same one has the same mark, however often it comes. */
    val mark: String get() = "$id ${at.toEpochMilli()}"

    /**
     * As `send` in packages/platform/src/reminders.ts gives it to the plugin, so a tap on it reaches the app in the same
     * way. Its moment has passed, and the plugin shows such a one at once.
     */
    fun toNotification(): JSONObject {
        val moment = JS_TIME.format(at)
        return JSONObject()
            .put("id", id)
            .put("title", title)
            .put("body", body)
            .put("largeBody", body)
            .put("channelId", category)
            .put("actionTypeId", buttons)
            .put("extra", JSONObject().put("at", moment).put("slots", slots).put("exact", true).put("channel", category))
            .put("schedule", JSONObject().put("at", moment).put("allowWhileIdle", true))
            .put("isExactNotification", true)
    }
}

class Clear(override val user: String, val done: List<Done>) : Push

/** Something that was done. What is left out stands for all, but never both `id` and `day`. */
class Done(private val type: String, private val id: String?, private val day: String?) {
    fun covers(slot: JSONObject): Boolean = type == slot.optString("type") &&
        (id == null || id == slot.optString("id")) &&
        (day == null || day == slot.optString("day"))
}

private const val VERSION = "1"
private val JS_TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'").withZone(ZoneOffset.UTC)

/** Null for a version or kind that this app doesn't know, and for one that is badly made. */
fun readPush(data: Map<String, String>): Push? = runCatching {
    if (data["v"] != VERSION) return null
    val user = data.getValue("user")
    val slots = JSONArray(data.getValue("slots"))
    when (data["kind"]) {
        "show" -> Show(
            user,
            id = data.getValue("id").toInt(),
            at = Instant.parse(data.getValue("at")),
            title = data.getValue("title"),
            body = data["body"].orEmpty(),
            category = data.getValue("category"),
            buttons = data["buttons"],
            slots
        )
        "clear" -> Clear(user, objects(slots).mapNotNull(::readDone))
        else -> null
    }
}.getOrNull()

private fun readDone(slot: JSONObject): Done? {
    fun text(key: String) = slot.optString(key).ifEmpty { null }
    val type = text("type") ?: return null
    if (text("id") == null && text("day") == null) return null
    return Done(type, text("id"), text("day"))
}

/** The slots of a notification that are still open. */
fun JSONArray.without(done: List<Done>): JSONArray =
    JSONArray(objects(this).filter { slot -> done.none { it.covers(slot) } })

private fun objects(array: JSONArray): List<JSONObject> = List(array.length()) { array.getJSONObject(it) }
