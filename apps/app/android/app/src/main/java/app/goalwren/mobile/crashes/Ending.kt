package app.goalwren.mobile.crashes

import org.json.JSONArray
import org.json.JSONObject

/*
 * What is kept of a crash: its kind and the places in the code. An error's own words are never read, because they can quote
 * anything. Nothing in this file needs Android, so all of it is tested without a phone.
 */

private const val MOST_PLACES = 20

/** The last calls before an error, without its words and without what caused it. */
fun endingOf(error: Throwable): JSONObject {
    // The first cause is where it began. What is around it only passed it on.
    val first = generateSequence(error) { it.cause }.take(10).last()
    return ending(first.javaClass.name, first.stackTrace.take(MOST_PLACES).map { placeOf("${it.className}.${it.methodName}", it.fileName, it.lineNumber) })
}

/** "  at app.goalwren.mobile.push.PushStore.remember(PushStore.kt:33)" in Android's own report about an app that hangs. */
private val CALL = Regex("""^\s+at ([\w$.<>-]+)\(([\w$.-]+):(\d+)\)$""")

/** What the main thread was doing when Android gave up waiting. The report names it first, in quotes. */
fun hangIn(report: Sequence<String>): JSONObject = ending(
    "ANR",
    report.dropWhile { !it.startsWith("\"main\"") }
        .takeWhile { it.isNotBlank() }
        .mapNotNull { CALL.find(it)?.destructured }
        .map { (name, file, line) -> placeOf(name, file, line.toInt()) }
        .take(MOST_PLACES)
        .toList()
)

/** A crash below Java, such as in the part that draws the pages. Android says only by which signal. */
fun signalEnding(signal: Int): JSONObject = ending("NativeCrash.signal$signal", emptyList())

private fun ending(type: String, places: List<JSONObject>) = JSONObject().put("type", type).put("places", JSONArray(places))

private fun placeOf(name: String, file: String?, line: Int) =
    JSONObject().put("name", name).put("file", file ?: "Unknown.java").put("line", line)
