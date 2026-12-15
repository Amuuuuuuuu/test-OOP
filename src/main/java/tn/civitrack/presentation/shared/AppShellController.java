package tn.civitrack.presentation.shared;

import java.io.InputStream;
import java.util.List;
import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Alert;
import javafx.scene.control.Button;
import javafx.scene.control.ContentDisplay;
import javafx.scene.control.Label;
import javafx.scene.control.Tooltip;
import javafx.scene.image.Image;
import javafx.scene.image.ImageView;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.HBox;
import javafx.scene.layout.StackPane;
import javafx.scene.layout.VBox;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Notification;
import tn.civitrack.navigation.Navigator;
import tn.civitrack.navigation.Route;
import tn.civitrack.navigation.ShellLayoutPolicy;
import tn.civitrack.navigation.ShellLayoutPolicy.ShellLayoutMode;
import tn.civitrack.presentation.components.IconManager;
import tn.civitrack.presentation.hybrid.StitchWebViewHost;
import tn.civitrack.session.SessionContext;

public class AppShellController {
    @FXML private BorderPane shellRoot;
    @FXML private VBox sidebarPane;
    @FXML private HBox sidebarHeaderExpandedRow;
    @FXML private HBox brandGroup;
    @FXML private StackPane logoBox;
    @FXML private VBox sidebarHeaderCollapsedCol;
    @FXML private HBox topbarPane;
    @FXML private ImageView logoImageView;
    @FXML private VBox brandTextContainer;
    @FXML private Label sidebarRoleSubtitle;
    @FXML private Button sidebarCollapseButton;
    @FXML private StackPane collapseIconSlot;
    @FXML private VBox navContainer;
    @FXML private HBox sidebarFooter;
    @FXML private Label sidebarFooterRoleLabel;

    @FXML private StackPane breadcrumbChevron1;
    @FXML private Label breadcrumbRoleLabel;
    @FXML private StackPane breadcrumbChevron2;
    @FXML private Label breadcrumbPageLabel;
    @FXML private Label topbarTitleLabel;
    @FXML private Button quickReportButton;
    @FXML private StackPane notificationWrap;
    @FXML private Button notificationButton;
    @FXML private StackPane notificationIconSlot;
    @FXML private Label notificationBadgeLabel;
    @FXML private Button profileButton;
    @FXML private Label avatarInitialsLabel;
    @FXML private Label userDisplayNameLabel;
    @FXML private Label userRoleBadgeLabel;
    @FXML private Button authActionButton;
    @FXML private HBox evaluationModeBanner;
    @FXML private Label evaluationModeLabel;
    @FXML private StackPane contentHost;

    private final Navigator navigator = new Navigator();
    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private StitchWebViewHost activeWebHost;
    private boolean sidebarCollapsed = false;
    private boolean manualCollapseOverride = false;
    private boolean dbModeResolved = false;
    private ShellLayoutMode currentLayoutMode = ShellLayoutMode.PUBLIC;

    @FXML
    public void initialize() {
        loadLogo();
        initShellIcons();
        navigator.setRouteHandler(this::renderRoute);
        SessionContext.getInstance().setNavigator(navigator);
        SessionContext.getInstance().setOnAuthChanged(() -> Platform.runLater(this::refreshShellChrome));
        refreshShellChrome();
        navigator.navigateTo(Route.PUBLIC_MAP);
    }

    private void initShellIcons() {
        IconManager.applyIcon(collapseIconSlot, "menu_open", IconManager.SIZE_MD);
        if (sidebarCollapseButton != null) {
            sidebarCollapseButton.setTooltip(new Tooltip("Réduire la barre latérale"));
        }
        IconManager.applyIcon(breadcrumbChevron1, "chevron_right", IconManager.SIZE_XS);
        IconManager.applyIcon(breadcrumbChevron2, "chevron_right", IconManager.SIZE_XS);
        IconManager.applyIcon(notificationIconSlot, "notifications", IconManager.SIZE_MD);
        IconManager.applyIcon(quickReportButton, "add_circle", 18.0);
        IconManager.applyIcon(authActionButton, "lock", 18.0);
    }

    public Navigator getNavigator() {
        return navigator;
    }

    public void bindResponsiveScene(Scene scene) {
        if (scene == null) return;
        scene.widthProperty().addListener((obs, oldW, newW) -> {
            if (!manualCollapseOverride) {
                boolean shouldCollapse = newW.doubleValue() < 1080.0;
                if (shouldCollapse != sidebarCollapsed) {
                    applySidebarCollapse(shouldCollapse);
                }
            }
        });
    }

    public void shutdown() {
        if (activeWebHost != null) {
            activeWebHost.dispose();
            activeWebHost = null;
        }
    }

    @FXML
    private void toggleSidebar() {
        manualCollapseOverride = true;
        applySidebarCollapse(!sidebarCollapsed);
    }

    private void applySidebarCollapse(boolean collapsed) {
        this.sidebarCollapsed = collapsed;
        boolean collapseBtnFocused = sidebarCollapseButton != null && sidebarCollapseButton.isFocused();

        if (collapsed) {
            if (!sidebarPane.getStyleClass().contains("shell-sidebar-collapsed")) {
                sidebarPane.getStyleClass().add("shell-sidebar-collapsed");
            }
            if (brandGroup != null) {
                brandGroup.getChildren().remove(logoBox);
            }
            if (sidebarHeaderExpandedRow != null) {
                sidebarHeaderExpandedRow.getChildren().remove(sidebarCollapseButton);
                sidebarHeaderExpandedRow.setVisible(false);
                sidebarHeaderExpandedRow.setManaged(false);
            }
            if (sidebarHeaderCollapsedCol != null && logoBox != null && sidebarCollapseButton != null) {
                sidebarHeaderCollapsedCol.getChildren().setAll(logoBox, sidebarCollapseButton);
                sidebarHeaderCollapsedCol.setVisible(true);
                sidebarHeaderCollapsedCol.setManaged(true);
            }
            IconManager.applyIcon(collapseIconSlot, "chevron_right", IconManager.SIZE_MD);
            if (sidebarCollapseButton != null) {
                sidebarCollapseButton.setAccessibleText("Déplier la barre latérale");
                sidebarCollapseButton.setTooltip(new Tooltip("Déplier la barre latérale"));
            }
            if (sidebarFooter != null) {
                sidebarFooter.setAlignment(Pos.CENTER);
            }
        } else {
            sidebarPane.getStyleClass().remove("shell-sidebar-collapsed");
            if (sidebarHeaderCollapsedCol != null) {
                sidebarHeaderCollapsedCol.getChildren().clear();
                sidebarHeaderCollapsedCol.setVisible(false);
                sidebarHeaderCollapsedCol.setManaged(false);
            }
            if (brandGroup != null && logoBox != null && brandTextContainer != null) {
                brandGroup.getChildren().setAll(logoBox, brandTextContainer);
            }
            if (sidebarHeaderExpandedRow != null && brandGroup != null && sidebarCollapseButton != null) {
                sidebarHeaderExpandedRow.getChildren().setAll(brandGroup, sidebarCollapseButton);
                sidebarHeaderExpandedRow.setVisible(true);
                sidebarHeaderExpandedRow.setManaged(true);
            }
            IconManager.applyIcon(collapseIconSlot, "menu_open", IconManager.SIZE_MD);
            if (sidebarCollapseButton != null) {
                sidebarCollapseButton.setAccessibleText("Réduire la barre latérale");
                sidebarCollapseButton.setTooltip(new Tooltip("Réduire la barre latérale"));
            }
            if (sidebarFooter != null) {
                sidebarFooter.setAlignment(Pos.CENTER_LEFT);
            }
        }

        brandTextContainer.setVisible(!collapsed);
        brandTextContainer.setManaged(!collapsed);
        sidebarFooterRoleLabel.setVisible(!collapsed);
        sidebarFooterRoleLabel.setManaged(!collapsed);
        rebuildNavigation();

        if (collapseBtnFocused && sidebarCollapseButton != null) {
            Platform.runLater(() -> sidebarCollapseButton.requestFocus());
        }
    }

    public void refreshShellChrome() {
        refreshShellChrome(navigator.getCurrentRoute());
        if (activeWebHost != null) {
            activeWebHost.syncLayoutState(navigator.getCurrentRoute());
        }
    }

    private void refreshShellChrome(Route route) {
        if (!dbModeResolved) {
            refreshDatabaseModeIndicator();
        }
        SessionContext ctx = SessionContext.getInstance();
        String role = ctx.getRole();
        boolean auth = ctx.isAuthenticated();
        ShellLayoutMode mode = ShellLayoutPolicy.resolveLayoutMode(auth, role, route);
        applyShellLayoutMode(mode);

        if (mode == ShellLayoutMode.PUBLIC) {
            quickReportButton.setVisible(false);
            quickReportButton.setManaged(false);
            notificationWrap.setVisible(false);
            notificationWrap.setManaged(false);
            profileButton.setVisible(false);
            profileButton.setManaged(false);
            updateNotificationBadge(0);
            navContainer.getChildren().clear();
            return;
        }

        String roleLabel = formatRoleLabel(role);
        sidebarRoleSubtitle.setText("Espace " + roleLabel);
        sidebarFooterRoleLabel.setText("Rôle : " + roleLabel);
        breadcrumbRoleLabel.setText(roleLabel);

        boolean canReport = ShellLayoutPolicy.isQuickReportVisible(auth, role);
        quickReportButton.setVisible(canReport);
        quickReportButton.setManaged(canReport);

        notificationWrap.setVisible(true);
        notificationWrap.setManaged(true);
        profileButton.setVisible(true);
        profileButton.setManaged(true);

        userDisplayNameLabel.setText(ctx.getDisplayName());
        userRoleBadgeLabel.setText(roleLabel);
        avatarInitialsLabel.setText(computeInitials(ctx.getDisplayName()));
        authActionButton.setText("Déconnexion");
        IconManager.applyIcon(authActionButton, "logout", 18.0);
        refreshUnreadNotificationsCount();

        rebuildNavigation();
    }

    private void applyShellLayoutMode(ShellLayoutMode mode) {
        this.currentLayoutMode = mode;
        boolean authenticatedLayout = mode == ShellLayoutMode.AUTHENTICATED;

        if (shellRoot != null) {
            if (authenticatedLayout) {
                if (shellRoot.getLeft() != sidebarPane) {
                    shellRoot.setLeft(sidebarPane);
                }
            } else {
                shellRoot.setLeft(null);
            }
        }
        sidebarPane.setVisible(authenticatedLayout);
        sidebarPane.setManaged(authenticatedLayout);

        if (topbarPane != null) {
            topbarPane.setVisible(authenticatedLayout);
            topbarPane.setManaged(authenticatedLayout);
        }
    }

    public void rebuildNavigation() {
        navContainer.getChildren().clear();
        if (currentLayoutMode != ShellLayoutMode.AUTHENTICATED) {
            return;
        }
        navContainer.setAlignment(sidebarCollapsed ? Pos.TOP_CENTER : Pos.TOP_LEFT);

        SessionContext ctx = SessionContext.getInstance();
        List<Route> visibleRoutes = ShellLayoutPolicy.sidebarRoutesForRole(ctx.isAuthenticated(), ctx.getRole());

        for (Route r : visibleRoutes) {
            if (!r.isAllowedForRole(ctx.getRole())) continue;
            StackPane icon = IconManager.createIcon(r.getIconName(), IconManager.SIZE_MD);

            Button btn = new Button(sidebarCollapsed ? "" : r.getTitle(), icon);
            btn.getStyleClass().add("nav-button");
            if (sidebarCollapsed) {
                btn.setContentDisplay(ContentDisplay.GRAPHIC_ONLY);
                btn.setMinSize(40, 40);
                btn.setPrefSize(40, 40);
                btn.setMaxSize(40, 40);
                btn.getStyleClass().add("nav-button-collapsed");
                btn.setTooltip(new Tooltip(r.getTitle()));
            } else {
                btn.setContentDisplay(ContentDisplay.LEFT);
                btn.setMaxWidth(Double.MAX_VALUE);
            }
            if (r == navigator.getCurrentRoute()) {
                btn.getStyleClass().add("nav-button-active");
            }
            btn.setOnAction(e -> safeNavigate(r));
            navContainer.getChildren().add(btn);
        }
    }

    private void renderRoute(Route route) {
        breadcrumbPageLabel.setText(route.getTitle());
        topbarTitleLabel.setText(route.getTitle());
        refreshShellChrome(route);

        if (activeWebHost != null) {
            activeWebHost.dispose();
            activeWebHost = null;
        }
        StitchWebViewHost host = new StitchWebViewHost(apiClient);
        this.activeWebHost = host;
        contentHost.getChildren().setAll(host);
        host.loadRoute(route);
    }

    private void safeNavigate(Route route) {
        try {
            navigator.navigateTo(route);
        } catch (SecurityException se) {
            Alert alert = new Alert(Alert.AlertType.WARNING, se.getMessage());
            alert.setGraphic(IconManager.createIcon("warning", IconManager.SIZE_LG, "#B45309"));
            alert.showAndWait();
        }
    }

    private void refreshDatabaseModeIndicator() {
        apiClient.getDatabaseModeAsync()
            .thenAccept(res -> Platform.runLater(() -> {
                dbModeResolved = true;
                boolean isH2 = Boolean.TRUE.equals(res.get("evaluationMode"));
                if (evaluationModeBanner != null) {
                    evaluationModeBanner.setVisible(isH2);
                    evaluationModeBanner.setManaged(isH2);
                }
                if (isH2 && evaluationModeLabel != null) {
                    Object label = res.get("label");
                    String text = (label != null && !String.valueOf(label).isBlank())
                        ? String.valueOf(label)
                        : "Evaluation Mode – Local H2 Database";
                    evaluationModeLabel.setText(text);
                }
            }))
            .exceptionally(ex -> null);
    }

    private void refreshUnreadNotificationsCount() {
        apiClient.getNotificationsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                long unread = list.stream().filter(n -> !n.estLue()).count();
                updateNotificationBadge(unread);
            }))
            .exceptionally(ex -> null);
    }

    private void updateNotificationBadge(long unread) {
        boolean show = unread > 0;
        notificationBadgeLabel.setVisible(show);
        notificationBadgeLabel.setManaged(show);
        notificationBadgeLabel.setText(unread > 99 ? "99+" : String.valueOf(unread));
        IconManager.applyIcon(
            notificationIconSlot,
            show ? "notifications_active" : "notifications",
            IconManager.SIZE_MD
        );
    }

    private void loadLogo() {
        try (InputStream is = getClass().getResourceAsStream("/images/civitrack-logo.png")) {
            if (is != null) {
                logoImageView.setImage(new Image(is));
            }
        } catch (Exception ignored) {
        }
    }

    private String formatRoleLabel(String role) {
        return switch (role != null ? role : "VISITOR") {
            case "CITOYEN" -> "Citoyen";
            case "AGENT" -> "Agent";
            case "ADMINISTRATEUR" -> "Administrateur";
            default -> "Visiteur";
        };
    }

    private String computeInitials(String name) {
        if (name == null || name.isBlank()) return "CT";
        String[] parts = name.trim().split("\\s+");
        if (parts.length == 1) {
            return parts[0].substring(0, Math.min(2, parts[0].length())).toUpperCase();
        }
        return (parts[0].substring(0, 1) + parts[parts.length - 1].substring(0, 1)).toUpperCase();
    }

    @FXML
    private void handleQuickReport() {
        safeNavigate(Route.CREATE_REPORT_WIZARD);
    }

    @FXML
    private void handleOpenNotifications() {
        safeNavigate(Route.NOTIFICATIONS);
    }

    @FXML
    private void handleOpenProfile() {
        safeNavigate(Route.PROFILE);
    }

    @FXML
    private void handleAuthAction() {
        if (SessionContext.getInstance().isAuthenticated()) {
            apiClient.logoutAsync()
                .handle((r, e) -> {
                    Platform.runLater(() -> {
                        SessionContext.getInstance().clear();
                        navigator.navigateTo(Route.PUBLIC_MAP);
                    });
                    return null;
                });
        } else {
            safeNavigate(Route.LOGIN);
        }
    }
}
