package app.goalwren.mobile.crashes

import android.os.Build
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** The native side of packages/platform/src/crash-reports.ts. */
@CapacitorPlugin(name = "Crashes")
class CrashesPlugin : Plugin() {

    /** The kind of phone, the same for everyone who has one. Never the name that its owner gave it. */
    @PluginMethod
    fun phone(call: PluginCall) = call.resolve(
        JSObject().put("maker", Build.MANUFACTURER).put("model", Build.MODEL).put("release", Build.VERSION.RELEASE)
    )

    @PluginMethod
    fun take(call: PluginCall) = call.resolve(JSObject().put("crashes", Crashes(context).take()))

    @PluginMethod
    fun forget(call: PluginCall) {
        Crashes(context).forget()
        call.resolve()
    }
}
