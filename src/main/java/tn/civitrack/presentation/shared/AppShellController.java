package tn.civitrack.presentation.shared;

import java.io.IOException;
import java.net.URL;
import java.util.List;
import javafx.fxml.FXML;
import javafx.fxml.FXMLLoader;
import javafx.scene.Node;
import javafx.scene.control.Alert;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import tn.civitrack.navigation.Navigator;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class AppShellController {
    @FXML private VBox navContainer;
    @FXML private Label breadcrumbLabel;
    @FXML private Label userBadgeLabel;
    @FXML private Button authActionButton;
    @FXML private StackPane contentHost;

    private final Navigator navigator = new Navigator();

    @FXML
    public void initialize() {
        navigator.setRouteHandler(this::renderRoute);
        SessionContext.getInstance().setNavigator(navigator);
        SessionContext.getInstance().setOnAuthChanged(this::rebuildNavigation);
        rebuildNavigation();
        navigator.navigateTo(Route.PUBLIC_MAP);
    }

    public Navigator getNavigator() {
        return navigator;
    }

    public void rebuildNavigation() {
        navContainer.getChildren().clear();
        String role = SessionContext.getInstance().getRole();
        userBadgeLabel.setText(SessionContext.getInstance().getDisplayName() + " (" + role + ")");
        authActionButton.setText(SessionContext.getInstance().isAuthenticated() ? "Déconnexion" : "Connexion");

        List<Route> visibleRoutes = List.of(
            Route.PUBLIC_MAP,
            Route.CREATE_REPORT_WIZARD,
            Route.ANONYMOUS_TRACK,
            Route.REGISTER,
            Route.CITIZEN_DASHBOARD,
            Route.MY_REPORTS,
            Route.AGENT_DASHBOARD,
            Route.SERVICE_REPORTS,
            Route.INTERVENTIONS,
            Route.SERVICE_STATS,
            Route.ADMIN_DASHBOARD,
            Route.ALL_REPORTS,
            Route.ASSIGNMENTS,
            Route.CONTESTATIONS,
            Route.SERVICES_MGMT,
            Route.AGENTS_MGMT,
            Route.ZONES_MGMT,
            Route.GLOBAL_STATS,
            Route.NOTIFICATIONS,
            Route.PROFILE
        );

        for (Route r : visibleRoutes) {
            if (!r.isAllowedForRole(role)) continue;
            Button btn = new Button(r.getTitle());
            btn.setMaxWidth(Double.MAX_VALUE);
            btn.getStyleClass().add("nav-button");
            if (r == navigator.getCurrentRoute()) {
                btn.getStyleClass().add("nav-button-active");
            }
            btn.setOnAction(e -> safeNavigate(r));
            navContainer.getChildren().add(btn);
        }
    }

    private void safeNavigate(Route route) {
        try {
            navigator.navigateTo(route);
        } catch (SecurityException se) {
            Alert alert = new Alert(Alert.AlertType.WARNING, se.getMessage());
            alert.showAndWait();
        }
    }

    private void renderRoute(Route route) {
        breadcrumbLabel.setText("CiviTrack / " + route.getTitle());
        rebuildNavigation();
        URL fxmlUrl = getClass().getResource(route.getFxmlPath());
        if (fxmlUrl == null) {
            contentHost.getChildren().setAll(buildFallbackCard(route, "Fichier FXML introuvable"));
            return;
        }
        try {
            FXMLLoader loader = new FXMLLoader(fxmlUrl);
            Node view = loader.load();
            contentHost.getChildren().setAll(view);
        } catch (IOException e) {
            contentHost.getChildren().setAll(buildFallbackCard(route, e.getMessage()));
        }
    }

    private Node buildFallbackCard(Route route, String detail) {
        VBox box = new VBox(8);
        box.getStyleClass().add("card");
        Label title = new Label(route.getTitle());
        title.getStyleClass().add("heading-xl");
        Label info = new Label("Vue FXML : " + route.getFxmlPath() + (detail != null ? " — " + detail : ""));
        info.setWrapText(true);
        info.setStyle("-fx-text-fill: #475569;");
        box.getChildren().addAll(title, info);
        return box;
    }

    @FXML
    private void handleAuthAction() {
        if (SessionContext.getInstance().isAuthenticated()) {
            SessionContext.getInstance().clear();
            navigator.navigateTo(Route.PUBLIC_MAP);
        } else {
            safeNavigate(Route.LOGIN);
        }
    }
}
