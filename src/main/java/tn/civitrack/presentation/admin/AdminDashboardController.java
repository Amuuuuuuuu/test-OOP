package tn.civitrack.presentation.admin;

import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class AdminDashboardController {
    @FXML private Label totalLabel;
    @FXML private Label pendingLabel;
    @FXML private Label inProgressLabel;
    @FXML private Label resolvedLabel;
    @FXML private Label statusLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        apiClient.getAdminStatsAsync()
            .thenAccept(stats -> Platform.runLater(() -> {
                totalLabel.setText(String.valueOf(stats.getOrDefault("total", 0)));
                pendingLabel.setText(String.valueOf(stats.getOrDefault("enAttenteValidation", 0)));
                inProgressLabel.setText(String.valueOf(stats.getOrDefault("enCoursTraitement", 0)));
                resolvedLabel.setText(String.valueOf(stats.getOrDefault("resolus", 0)));
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur statistiques : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void openAllReports() {
        SessionContext.getInstance().navigateTo(Route.ALL_REPORTS);
    }

    @FXML
    private void openAssignments() {
        SessionContext.getInstance().navigateTo(Route.ASSIGNMENTS);
    }
}
