package tn.civitrack.presentation.citizen;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class MyReportsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> reportsListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Signalement> reports = List.of();

    @FXML
    public void initialize() {
        loadReports();
    }

    @FXML
    public void loadReports() {
        statusLabel.setText("Chargement...");
        apiClient.getMySignalementsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                reports = list;
                reportsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(s -> s.getReference() + " — " + s.getTitre()
                            + " [" + s.getStatut().getLibelle() + "] ("
                            + (s.getPriorite() != null ? s.getPriorite() : s.getPrioriteSuggeree()) + ")")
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
    private void openSelected() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= reports.size()) {
            statusLabel.setText("Sélectionnez un signalement.");
            return;
        }
        SessionContext.getInstance().setSelectedSignalement(reports.get(idx));
        SessionContext.getInstance().navigateTo(Route.CITIZEN_REPORT_DETAIL);
    }
}
