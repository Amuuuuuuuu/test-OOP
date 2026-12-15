package tn.civitrack.presentation.admin;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.Priorite;

public class AllReportsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> reportsListView;
    @FXML private ComboBox<Priorite> prioriteCombo;
    @FXML private TextArea commentArea;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Signalement> reports = List.of();

    @FXML
    public void initialize() {
        prioriteCombo.setItems(FXCollections.observableArrayList(Priorite.values()));
        prioriteCombo.setValue(Priorite.MOYENNE);
        loadReports();
    }

    @FXML
    public void loadReports() {
        apiClient.getAllSignalementsAdminAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                reports = list;
                reportsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(s -> s.getReference() + " — " + s.getTitre()
                            + " [" + s.getStatut().getLibelle() + "] | Prio: "
                            + (s.getPriorite() != null ? s.getPriorite() : s.getPrioriteSuggeree()))
                        .toList()
                ));
                statusLabel.setText(list.size() + " signalement(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleValidate() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= reports.size()) {
            statusLabel.setText("Sélectionnez un signalement.");
            return;
        }
        Priorite prio = prioriteCombo.getValue();
        if (prio == null) {
            statusLabel.setText("Choisissez une priorité finale.");
            return;
        }
        apiClient.validerSignalementAdminAsync(reports.get(idx).getId(), prio.name(), commentArea.getText())
            .thenAccept(s -> Platform.runLater(() -> {
                commentArea.clear();
                loadReports();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec validation : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleResolve() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= reports.size()) {
            statusLabel.setText("Sélectionnez un signalement.");
            return;
        }
        apiClient.resoudreSignalementAdminAsync(reports.get(idx).getId(), commentArea.getText())
            .thenAccept(s -> Platform.runLater(() -> {
                commentArea.clear();
                loadReports();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec résolution : " + ex.getMessage()));
                return null;
            });
    }
}
