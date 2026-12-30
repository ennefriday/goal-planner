package app.goalwren.mobile

import android.app.Application
import app.goalwren.mobile.crashes.Crashes

/** Here and not with the screen, because a push can start the app without one. */
class GoalwrenApp : Application() {

    override fun onCreate() {
        super.onCreate()
        Crashes(this).watch()
    }
}
