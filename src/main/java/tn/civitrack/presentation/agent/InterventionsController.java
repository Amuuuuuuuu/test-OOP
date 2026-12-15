package tn.civitrack.presentation.agent;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Intervention;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class InterventionsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> interventionsListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Intervention> interventions = List.of();

    @FXML
    public void initialize() {
        loadInterventions();
    }

    @FXML
    public void loadInterventions() {
        apiClient.getServiceInterventionsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                interventions = list;
                interventionsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(i -> "#" + i.getId() + " | Sig #" + i.getIdSignalement()
                            + " | " + (i.getNomEquipe() != null ? i.getNomEquipe() : "-")
                            + " [" + i.getStatut().getLibelle() + "] — " + i.getDateProgrammation())
                        .toList()
                ));
                statusLabel.setText(list.size() + " intervention(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void openSelected() {
        int idx = interventionsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= interventions.size()) {
            statusLabel.setText("Sélectionnez une intervention.");
            return;
        }
        SessionContext.getInstance().setSelectedIntervention(interventions.get(idx));
        SessionContext.getInstance().navigateTo(Route.INTERVENTION_DETAIL);
    }
}
