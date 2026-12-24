package app.goalwren.mobile;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import app.goalwren.mobile.push.PushPlugin;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Our own plugin, so Capacitor doesn't find it by itself. It has to be there before the page loads.
        registerPlugin(PushPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
