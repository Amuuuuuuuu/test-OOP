package tn.civitrack.presentation.agent;

import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.enums.StatutIntervention;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class AgentDashboardController {
    @FXML private Label reportsCountLabel;
    @FXML private Label activeInterventionsLabel;
    @FXML private Label completedInterventionsLabel;
    @FXML private Label statusLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        apiClient.getServiceSignalementsAsync()
            .thenAccept(list -> Platform.runLater(() -> reportsCountLabel.setText(String.valueOf(list.size()))))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur dossiers service : " + ex.getMessage()));
                return null;
            });

        apiClient.getServiceInterventionsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                long active = list.stream().filter(i -> i.getStatut().isActive()).count();
                long done = list.stream().filter(i -> i.getStatut() == StatutIntervention.TERMINEE).count();
                activeInterventionsLabel.setText(String.valueOf(active));
                completedInterventionsLabel.setText(String.valueOf(done));
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur interventions : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void openServiceReports() {
        SessionContext.getInstance().navigateTo(Route.SERVICE_REPORTS);
    }

    @FXML
    private void openInterventions() {
        SessionContext.getInstance().navigateTo(Route.INTERVENTIONS);
    }
}
