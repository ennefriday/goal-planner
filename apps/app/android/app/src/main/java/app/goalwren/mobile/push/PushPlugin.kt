package app.goalwren.mobile.push

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.tasks.Task
import com.google.firebase.messaging.FirebaseMessaging

/** The native side of packages/platform/src/push.ts. */
@CapacitorPlugin(name = "Push")
class PushPlugin : Plugin() {

    override fun load() {
        current = this
    }

    override fun handleOnDestroy() {
        if (current === this) current = null
    }

    /**
     * Firebase gives the address to `PushService.onRegistered`, each time this is called. It is the app's installation id,
     * which since 2026 stands in for the registration token.
     */
    @PluginMethod
    fun register(call: PluginCall) = answer(call) { it.register() }

    @PluginMethod
    fun unregister(call: PluginCall) = answer(call) { it.unregister() }

    @PluginMethod
    fun follow(call: PluginCall) {
        val user = call.getString("user") ?: return call.reject("No user")
        val after = if (call.data.has("after")) call.data.getLong("after") else null
        synchronized(PushService.LOCK) { PushStore(context).follow(user, after) }
        call.resolve()
    }

    @PluginMethod
    fun forget(call: PluginCall) {
        synchronized(PushService.LOCK) { PushStore(context).forget() }
        call.resolve()
    }

    private fun answer(call: PluginCall, ask: (FirebaseMessaging) -> Task<*>) {
        try {
            ask(FirebaseMessaging.getInstance()).addOnCompleteListener { done ->
                if (done.isSuccessful) call.resolve() else call.reject(done.exception?.message ?: "Push is not available")
            }
        } catch (error: IllegalStateException) {
            // Built without google-services.json.
            call.reject("Push is not set up", error)
        }
    }

    private fun tell(token: String) = notifyListeners("token", JSObject().put("token", token), true)

    companion object {
        @Volatile
        private var current: PushPlugin? = null

        fun hear(token: String) {
            current?.tell(token)
        }
    }
}
