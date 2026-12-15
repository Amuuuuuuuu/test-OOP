package tn.civitrack.presentation.publicspace;

import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class PublicReportDetailController {
    @FXML private Label titleLabel;
    @FXML private Label statusBadgeLabel;
    @FXML private Label metaLabel;
    @FXML private Label descriptionLabel;
    @FXML private ListView<String> historyListView;
    @FXML private TextField confirmCommentField;
    @FXML private TextArea commentArea;
    @FXML private Label feedbackLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private Signalement current;

    @FXML
    public void initialize() {
        current = SessionContext.getInstance().getSelectedSignalement();
        if (current == null) {
            titleLabel.setText("Aucun signalement sélectionné");
            return;
        }
        titleLabel.setText(current.getReference() + " — " + current.getTitre());
        statusBadgeLabel.setText(current.getStatut().getLibelle());
        metaLabel.setText("Type : " + current.getTypeProbleme().getLibelle()
            + " | Coordonnées : " + current.getLatitude() + ", " + current.getLongitude()
            + (current.getAdresse() != null ? " | " + current.getAdresse() : ""));
        descriptionLabel.setText(current.getDescription());
        loadHistory();
    }

    private void loadHistory() {
        apiClient.getHistoriqueAsync(current.getId())
            .thenAccept(items -> Platform.runLater(() -> historyListView.setItems(
                FXCollections.observableArrayList(items.stream()
                    .map(h -> h.getDateModification() + " : " + h.getNouveauStatut().getLibelle()
                        + (h.getCommentaire() != null ? " (" + h.getCommentaire() + ")" : ""))
                    .toList())
            )))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Historique indisponible : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleConfirm() {
        if (current == null) return;
        if (!"CITOYEN".equals(SessionContext.getInstance().getRole())) {
            feedbackLabel.setText("Connectez-vous en tant que Citoyen pour confirmer ce signalement.");
            return;
        }
        apiClient.confirmerSignalementAsync(current.getId(), confirmCommentField.getText())
            .thenAccept(r -> Platform.runLater(() -> feedbackLabel.setText("Confirmation enregistrée.")))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleComment() {
        if (current == null) return;
        if (!SessionContext.getInstance().isAuthenticated()) {
            feedbackLabel.setText("Authentification requise pour commenter.");
            return;
        }
        String text = commentArea.getText();
        if (text == null || text.isBlank()) {
            feedbackLabel.setText("Le commentaire est vide.");
            return;
        }
        apiClient.commenterSignalementAsync(current.getId(), text.trim())
            .thenAccept(r -> Platform.runLater(() -> {
                commentArea.clear();
                feedbackLabel.setText("Commentaire publié.");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleBack() {
        SessionContext.getInstance().navigateTo(Route.PUBLIC_MAP);
    }
}
