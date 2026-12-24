package app.goalwren.mobile.push

import android.util.Log
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** Hears every push, also while the app is closed. All of them are data only, so nothing is shown unless we do. */
class PushService : FirebaseMessagingService() {

    override fun onMessageReceived(message: RemoteMessage) {
        val push = readPush(message.data) ?: return
        // One at a time, and never while an account is being forgotten.
        synchronized(LOCK) {
            try {
                receive(push)
            } catch (error: Exception) {
                // Never the content: other apps can't read the log, but bug reports hold it.
                Log.e("Push", "Could not handle a push", error)
            }
        }
    }

    private fun receive(push: Push) {
        val store = PushStore(this)
        val user = store.user
        // Someone signed out while there was no connection. There is one now.
        if (user == null) {
            FirebaseMessaging.getInstance().unregister()
            return
        }
        if (push.user != user) return
        when (push) {
            is Show -> {
                if (!push.isWanted(store.after) || store.wasShown(push)) return
                if (PhoneReminders(this).show(push)) store.remember(push)
            }
            is Clear -> PhoneReminders(this).clear(push.done)
        }
    }

    /** Also when Firebase gives this phone a new address. If the app is closed, it asks again when it opens. */
    override fun onRegistered(installationId: String) = PushPlugin.hear(installationId)

    companion object {
        val LOCK = Any()
    }
}
