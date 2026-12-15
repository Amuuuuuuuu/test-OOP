package tn.civitrack.presentation.citizen;

import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class CitizenDashboardController {
    @FXML private Label totalLabel;
    @FXML private Label inProgressLabel;
    @FXML private Label resolvedLabel;
    @FXML private TextField linkRefField;
    @FXML private PasswordField linkCodeField;
    @FXML private Label statusLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadSummary();
    }

    private void loadSummary() {
        apiClient.getMySignalementsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                totalLabel.setText(String.valueOf(list.size()));
                long resolved = list.stream().filter(s -> s.getStatut() == StatutSignalement.RESOLU).count();
                long inProgress = list.stream().filter(s ->
                    s.getStatut() != StatutSignalement.RESOLU &&
                    s.getStatut() != StatutSignalement.REJETE &&
                    s.getStatut() != StatutSignalement.DOUBLON
                ).count();
                inProgressLabel.setText(String.valueOf(inProgress));
                resolvedLabel.setText(String.valueOf(resolved));
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Impossible de charger vos statistiques : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleLinkAnonymous() {
        String ref = linkRefField.getText();
        String code = linkCodeField.getText();
        if (ref == null || ref.isBlank() || code == null || code.isBlank()) {
            statusLabel.setText("Référence et code secret obligatoires.");
            return;
        }
        apiClient.linkAnonymousAsync(ref.trim(), code.trim())
            .thenAccept(s -> Platform.runLater(() -> {
                linkRefField.clear();
                linkCodeField.clear();
                statusLabel.setText("Signalement " + s.getReference() + " rattaché à votre compte.");
                loadSummary();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec rattachement : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleCreateReport() {
        SessionContext.getInstance().navigateTo(Route.CREATE_REPORT_WIZARD);
    }

    @FXML
    private void handleMyReports() {
        SessionContext.getInstance().navigateTo(Route.MY_REPORTS);
    }
}
