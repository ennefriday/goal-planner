package app.goalwren.mobile;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import app.goalwren.mobile.crashes.CrashesPlugin;
import app.goalwren.mobile.push.PushPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Our own plugins, so Capacitor doesn't find them by itself. They have to be there before the page loads.
        registerPlugin(PushPlugin.class);
        registerPlugin(CrashesPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
