package tn.civitrack.presentation.agent;

import java.util.Map;
import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.TextArea;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Intervention;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class InterventionDetailController {
    @FXML private Label titleLabel;
    @FXML private Label statutLabel;
    @FXML private Label metaLabel;
    @FXML private TextArea travauxArea;
    @FXML private TextArea observationArea;
    @FXML private TextField motifField;
    @FXML private TextField nouvelleDateField;
    @FXML private Label feedbackLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private Intervention current;

    @FXML
    public void initialize() {
        current = SessionContext.getInstance().getSelectedIntervention();
        if (current == null) {
            titleLabel.setText("Aucune intervention sélectionnée");
            return;
        }
        titleLabel.setText("Intervention #" + current.getId() + " (Signalement #" + current.getIdSignalement() + ")");
        statutLabel.setText(current.getStatut().getLibelle());
        metaLabel.setText("Équipe : " + current.getNomEquipe()
            + " | Durée estimée : " + current.getDureeEstimee() + " min"
            + " | Programmée : " + current.getDateProgrammation());
        if (current.getDescriptionTravaux() != null) travauxArea.setText(current.getDescriptionTravaux());
        if (current.getObservation() != null) observationArea.setText(current.getObservation());
    }

    @FXML
    private void handleStart() {
        executeAction(Map.of(
            "idSignalement", current.getIdSignalement(),
            "idIntervention", current.getId(),
            "action", "DEMARRER"
        ), "Intervention démarrée.");
    }

    @FXML
    private void handleReschedule() {
        executeAction(Map.of(
            "idSignalement", current.getIdSignalement(),
            "idIntervention", current.getId(),
            "action", "REPORTER",
            "nouvelleDate", nouvelleDateField.getText() != null ? nouvelleDateField.getText().trim() : "",
            "motif", motifField.getText() != null ? motifField.getText().trim() : ""
        ), "Intervention reportée.");
    }

    @FXML
    private void handleFinish() {
        executeAction(Map.of(
            "idSignalement", current.getIdSignalement(),
            "idIntervention", current.getId(),
            "action", "TERMINER",
            "descriptionTravaux", travauxArea.getText() != null ? travauxArea.getText().trim() : "",
            "observation", observationArea.getText() != null ? observationArea.getText().trim() : ""
        ), "Intervention terminée. En attente de décision de résolution Admin.");
    }

    @FXML
    private void handleCancel() {
        executeAction(Map.of(
            "idSignalement", current.getIdSignalement(),
            "idIntervention", current.getId(),
            "action", "ANNULER",
            "motif", motifField.getText() != null ? motifField.getText().trim() : "",
            "travauxPartiels", travauxArea.getText() != null ? travauxArea.getText().trim() : ""
        ), "Intervention annulée.");
    }

    private void executeAction(Map<String, Object> payload, String okMessage) {
        if (current == null) return;
        apiClient.actionInterventionAsync(payload)
            .thenAccept(r -> Platform.runLater(() -> feedbackLabel.setText(okMessage)))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleBack() {
        SessionContext.getInstance().navigateTo(Route.INTERVENTIONS);
    }
}
