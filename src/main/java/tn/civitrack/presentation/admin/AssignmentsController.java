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
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutSignalement;

public class AssignmentsController {
    public record ServiceItem(long id, String label) {
        @Override public String toString() { return label; }
    }

    @FXML private Label statusLabel;
    @FXML private ListView<String> reportsListView;
    @FXML private ComboBox<ServiceItem> serviceCombo;
    @FXML private TextArea commentArea;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Signalement> assignableReports = List.of();

    @FXML
    public void initialize() {
        loadData();
    }

    @FXML
    public void loadData() {
        apiClient.getAllSignalementsAdminAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                assignableReports = list.stream()
                    .filter(s -> s.getStatut() == StatutSignalement.VALIDE
                        || s.getStatut() == StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT)
                    .toList();
                reportsListView.setItems(FXCollections.observableArrayList(
                    assignableReports.stream()
                        .map(s -> s.getReference() + " — " + s.getTitre()
                            + " (" + s.getTypeProbleme().getLibelle() + ") [" + s.getStatut().getLibelle() + "]")
                        .toList()
                ));
                statusLabel.setText(assignableReports.size() + " signalement(s) affectable(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });

        apiClient.getServicesAsync()
            .thenAccept(services -> Platform.runLater(() -> {
                var items = services.stream()
                    .filter(Service::isActif)
                    .map(s -> new ServiceItem(s.getId(), s.getNom()))
                    .toList();
                serviceCombo.setItems(FXCollections.observableArrayList(items));
            }))
            .exceptionally(ex -> null);
    }

    @FXML
    private void handleAssign() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        ServiceItem srv = serviceCombo.getValue();
        if (idx < 0 || idx >= assignableReports.size() || srv == null) {
            statusLabel.setText("Sélectionnez un signalement et un service.");
            return;
        }
        apiClient.affecterServiceAdminAsync(assignableReports.get(idx).getId(), srv.id(), commentArea.getText())
            .thenAccept(aff -> Platform.runLater(() -> {
                commentArea.clear();
                loadData();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec affectation : " + ex.getMessage()));
                return null;
            });
    }
}
