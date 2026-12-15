package tn.civitrack.presentation.admin;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Contestation;

public class ContestationsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> contestationsListView;
    @FXML private TextArea decisionArea;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Contestation> contestations = List.of();

    @FXML
    public void initialize() {
        loadContestations();
    }

    @FXML
    public void loadContestations() {
        apiClient.getContestationsAdminAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                contestations = list;
                contestationsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(c -> "#" + c.getId() + " | Sig #" + c.getIdSignalement()
                            + " [" + c.getStatutContestation().getLibelle() + "] — " + c.getMotif())
                        .toList()
                ));
                statusLabel.setText(list.size() + " contestation(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleAccept() {
        decide(true);
    }

    @FXML
    private void handleReject() {
        decide(false);
    }

    private void decide(boolean accept) {
        int idx = contestationsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= contestations.size()) {
            statusLabel.setText("Sélectionnez une contestation.");
            return;
        }
        String dec = decisionArea.getText();
        if (dec == null || dec.isBlank()) {
            statusLabel.setText("Justification obligatoire.");
            return;
        }
        apiClient.deciderContestationAdminAsync(contestations.get(idx).getId(), accept, dec.trim())
            .thenAccept(c -> Platform.runLater(() -> {
                decisionArea.clear();
                loadContestations();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec décision : " + ex.getMessage()));
                return null;
            });
    }
}
