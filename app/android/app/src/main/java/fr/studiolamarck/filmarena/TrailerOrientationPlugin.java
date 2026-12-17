package fr.studiolamarck.filmarena;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Unlocks landscape rotation strictly during trailer projection and restores
 * portrait lock immediately upon leaving playback.
 */
@CapacitorPlugin(name = "TrailerOrientation")
public class TrailerOrientationPlugin extends Plugin {

    @PluginMethod
    public void allowLandscape(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_USER);
            call.resolve();
        });
    }

    @PluginMethod
    public void lockPortrait(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve();
            return;
        }
        activity.runOnUiThread(() -> {
            activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
            call.resolve();
        });
    }
}
