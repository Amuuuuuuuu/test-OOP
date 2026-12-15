package tn.civitrack.presentation.citizen;

import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class CitizenReportDetailController {
    @FXML private Label titleLabel;
    @FXML private Label statusBadgeLabel;
    @FXML private Label metaLabel;
    @FXML private Label descriptionLabel;
    @FXML private ListView<String> historyListView;
    @FXML private TextArea contestationMotifArea;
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
            + " | Priorité : " + (current.getPriorite() != null ? current.getPriorite() : current.getPrioriteSuggeree()));
        descriptionLabel.setText(current.getDescription());
        apiClient.getHistoriqueAsync(current.getId())
            .thenAccept(items -> Platform.runLater(() -> historyListView.setItems(
                FXCollections.observableArrayList(items.stream()
                    .map(h -> h.getDateModification() + " → " + h.getNouveauStatut().getLibelle()
                        + (h.getCommentaire() != null ? " : " + h.getCommentaire() : ""))
                    .toList())
            )))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Erreur historique : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleSubmitContestation() {
        if (current == null) return;
        String motif = contestationMotifArea.getText();
        if (motif == null || motif.isBlank()) {
            feedbackLabel.setText("Veuillez saisir un motif de contestation.");
            return;
        }
        apiClient.creerContestationAsync(current.getId(), motif.trim())
            .thenAccept(c -> Platform.runLater(() -> {
                contestationMotifArea.clear();
                feedbackLabel.setText("Contestation #" + c.getId() + " enregistrée.");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> feedbackLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleComment() {
        if (current == null) return;
        String text = commentArea.getText();
        if (text == null || text.isBlank()) {
            feedbackLabel.setText("Commentaire vide.");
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
        SessionContext.getInstance().navigateTo(Route.MY_REPORTS);
    }
}
