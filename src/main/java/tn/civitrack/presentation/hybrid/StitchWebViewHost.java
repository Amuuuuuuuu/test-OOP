package tn.civitrack.presentation.hybrid;

import java.net.URL;
import javafx.concurrent.Worker;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.ProgressIndicator;
import javafx.scene.layout.HBox;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import javafx.scene.web.WebEngine;
import javafx.scene.web.WebView;
import netscape.javascript.JSObject;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.navigation.Route;
import tn.civitrack.presentation.components.IconManager;

/**
 * Reusable JavaFX WebView host rendering bundled Google Stitch HTML pages with controlled
 * lifecycle, loading/error states, navigation security boundary, and JS-Java bridge.
 */
public class StitchWebViewHost extends StackPane {
    private final WebView webView;
    private final WebEngine engine;
    private final CiviTrackBridge bridge;
    private final VBox loadingOverlay;
    private final VBox errorOverlay;
    private final Label errorDetailLabel;
    private Route currentRoute;
    private boolean disposed = false;

    public StitchWebViewHost(CiviTrackApiClient apiClient) {
        this.webView = new WebView();
        this.engine = webView.getEngine();
        this.engine.setJavaScriptEnabled(true);
        this.bridge = new CiviTrackBridge(engine, apiClient);

        ProgressIndicator spinner = new ProgressIndicator();
        spinner.setMaxSize(42, 42);
        Label loadingText = new Label("Chargement de l'interface CiviTrack...");
        loadingText.setStyle("-fx-text-fill: #475569; -fx-font-size: 13px;");
        this.loadingOverlay = new VBox(12, spinner, loadingText);
        this.loadingOverlay.setAlignment(Pos.CENTER);
        this.loadingOverlay.setStyle("-fx-background-color: #F4F7FA;");

        Label errTitle = new Label("Impossible d'afficher l'écran");
        errTitle.getStyleClass().add("heading-section");
        HBox errHeader = new HBox(10, IconManager.createIcon("error_outline", IconManager.SIZE_LG, "#B91C1C"), errTitle);
        errHeader.setAlignment(Pos.CENTER_LEFT);
        this.errorDetailLabel = new Label();
        this.errorDetailLabel.setWrapText(true);
        this.errorDetailLabel.setStyle("-fx-text-fill: #475569;");
        Button retryBtn = new Button("Réessayer");
        retryBtn.getStyleClass().add("btn-primary");
        IconManager.applyIcon(retryBtn, "refresh", IconManager.SIZE_SM);
        retryBtn.setOnAction(e -> reload());
        VBox errCard = new VBox(12, errHeader, errorDetailLabel, retryBtn);
        errCard.getStyleClass().add("card");
        errCard.setMaxWidth(460);
        errCard.setAlignment(Pos.CENTER_LEFT);
        this.errorOverlay = new VBox(errCard);
        this.errorOverlay.setAlignment(Pos.CENTER);
        this.errorOverlay.setPadding(new Insets(24));
        this.errorOverlay.setStyle("-fx-background-color: #F4F7FA;");
        this.errorOverlay.setVisible(false);
        this.errorOverlay.setManaged(false);

        getChildren().addAll(webView, loadingOverlay, errorOverlay);
        wireEngineListeners();
    }

    private void wireEngineListeners() {
        engine.getLoadWorker().stateProperty().addListener((obs, oldState, newState) -> {
            if (disposed) return;
            if (newState == Worker.State.RUNNING || newState == Worker.State.SCHEDULED) {
                showLoading(true);
                showError(false, null);
            } else if (newState == Worker.State.SUCCEEDED) {
                attachBridge();
                showLoading(false);
                showError(false, null);
            } else if (newState == Worker.State.FAILED) {
                Throwable ex = engine.getLoadWorker().getException();
                showLoading(false);
                showError(true, ex != null ? ex.getMessage() : "Erreur de chargement WebView");
            }
        });

        engine.setOnError(event -> {
            if (!disposed && event != null) {
                showLoading(false);
                showError(true, event.getMessage());
            }
        });

        // Prevent unintercepted external links from navigating the desktop WebView away from bundled pages
        engine.locationProperty().addListener((obs, oldLoc, newLoc) -> {
            if (disposed || newLoc == null || newLoc.isBlank() || "about:blank".equals(newLoc)) return;
            if (!isBundledLocalLocation(newLoc)) {
                engine.getLoadWorker().cancel();
                if (oldLoc != null && isBundledLocalLocation(oldLoc)) {
                    engine.load(oldLoc);
                }
            }
        });
    }

    private boolean isBundledLocalLocation(String loc) {
        return loc.startsWith("jar:") || loc.startsWith("file:") || loc.startsWith("jrt:");
    }

    private void attachBridge() {
        try {
            Object winObj = engine.executeScript("window");
            if (winObj instanceof JSObject win) {
                win.setMember("civitrackHost", bridge);
                String ctxJson = bridge.buildInitialContextJson();
                win.call("__onCiviTrackHostReady", ctxJson);
            }
        } catch (Exception e) {
            showError(true, "Initialisation du pont JavaFX impossible : " + e.getMessage());
        }
    }

    public void loadRoute(Route route) {
        if (disposed || route == null) return;
        this.currentRoute = route;
        bridge.setCurrentRoute(route);
        URL url = getClass().getResource(route.getWebResourcePath());
        if (url == null) {
            showLoading(false);
            showError(true, "Ressource HTML introuvable : " + route.getWebResourcePath());
            return;
        }
        showLoading(true);
        showError(false, null);
        engine.load(url.toExternalForm());
    }

    public void syncLayoutState(Route route) {
        if (disposed) return;
        if (route != null) {
            this.currentRoute = route;
            bridge.setCurrentRoute(route);
        }
        if (engine.getLoadWorker().getState() == Worker.State.SUCCEEDED) {
            try {
                String ctxJson = bridge.buildInitialContextJson();
                Object winObj = engine.executeScript("window");
                if (winObj instanceof JSObject win) {
                    win.call("__civitrackUpdateLayout", ctxJson);
                }
            } catch (Exception ignored) {
            }
        }
    }

    public void reload() {
        if (currentRoute != null && !disposed) {
            loadRoute(currentRoute);
        }
    }

    public void dispose() {
        if (disposed) return;
        disposed = true;
        bridge.markDisposed();
        try {
            engine.getLoadWorker().cancel();
            engine.load("about:blank");
        } catch (Exception ignored) {
        }
    }

    private void showLoading(boolean visible) {
        loadingOverlay.setVisible(visible);
        loadingOverlay.setManaged(visible);
    }

    private void showError(boolean visible, String message) {
        errorOverlay.setVisible(visible);
        errorOverlay.setManaged(visible);
        if (message != null) {
            errorDetailLabel.setText(message);
        }
    }
}
