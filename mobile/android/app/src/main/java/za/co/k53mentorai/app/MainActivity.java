package za.co.k53mentorai.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Logger;
import com.getcapacitor.PluginConfig;
import java.util.Arrays;

public class MainActivity extends BridgeActivity {

    /**
     * True while the activity is being recreated from saved state (process
     * death, then the user comes back). Android hands the recreated activity
     * the intent that first launched it, and a one-time auth link replayed
     * then is already spent: it would land on "link expired" over a page the
     * learner was using.
     */
    private boolean restoring;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        restoring = savedInstanceState != null;
        // BridgeActivity.load() calls onNewIntent(getIntent()) inside
        // super.onCreate, after the bridge has started loading the start page.
        // That is where a cold-start App Link is picked up.
        super.onCreate(savedInstanceState);
        restoring = false;
        EdgeToEdge.enable(this);
    }

    /** Every intent: the launch intent (via load()) and links tapped while running (singleTask). */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (restoring || intent == null) return;
        // Reopening from recents replays the launch intent too, link and all.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        if (!Intent.ACTION_VIEW.equals(intent.getAction())) return;

        Bridge bridge = getBridge();
        if (bridge == null || bridge.getWebView() == null) return;
        // Below minWebViewVersion the bridge shows the error page on purpose;
        // don't navigate past it.
        if (!bridge.isMinimumWebViewInstalled()) return;

        Uri link = intent.getData();
        String url = allowedAppLink(bridge, link);
        if (url == null) {
            Logger.warn("AppLinks", "Ignoring a link the app does not handle");
            return;
        }
        // Consumed: a later re-delivery of this same intent object loads nothing.
        intent.setData(null);
        bridge.getWebView().post(() -> bridge.getWebView().loadUrl(url));
    }

    /**
     * The URL to load for an incoming link, or null to ignore it. Only https,
     * only the configured host (and only when it is the host the WebView
     * serves, so a preview build doesn't wander to production), no port or
     * user info, and only an exact allowlisted path. Never an arbitrary URL
     * from an intent: any app can send one.
     */
    static String allowedAppLink(Bridge bridge, Uri link) {
        if (link == null || !link.isHierarchical()) return null;
        PluginConfig config = bridge.getConfig().getPluginConfiguration("AppLinks");
        String host = config.getString("host");
        String[] paths = config.getArray("paths", new String[0]);
        if (host == null || host.isEmpty() || paths.length == 0) return null;

        String serverUrl = bridge.getServerUrl();
        if (serverUrl == null || !host.equals(Uri.parse(serverUrl).getHost())) return null;

        if (!"https".equals(link.getScheme())) return null;
        if (!host.equals(link.getHost())) return null;
        if (link.getPort() != -1 || link.getUserInfo() != null) return null;
        String path = link.getEncodedPath();
        if (path == null || !Arrays.asList(paths).contains(path)) return null;

        // Rebuilt from the checked parts rather than passed through.
        Uri.Builder safe = new Uri.Builder().scheme("https").encodedAuthority(host).encodedPath(path);
        String query = link.getEncodedQuery();
        if (query != null) safe.encodedQuery(query);
        return safe.build().toString();
    }
}
