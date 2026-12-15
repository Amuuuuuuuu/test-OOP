package tn.civitrack.presentation.agent;

import java.util.EnumMap;
import java.util.Map;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.enums.StatutIntervention;

public class ServiceStatsController {
    @FXML private Label summaryLabel;
    @FXML private ListView<String> breakdownListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadStats();
    }

    @FXML
    public void loadStats() {
        apiClient.getServiceInterventionsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                Map<StatutIntervention, Long> counts = new EnumMap<>(StatutIntervention.class);
                for (StatutIntervention st : StatutIntervention.values()) counts.put(st, 0L);
                for (Intervention i : list) counts.merge(i.getStatut(), 1L, Long::sum);
                summaryLabel.setText("Total interventions du service : " + list.size());
                breakdownListView.setItems(FXCollections.observableArrayList(
                    counts.entrySet().stream()
                        .map(e -> e.getKey().getLibelle() + " : " + e.getValue())
                        .toList()
                ));
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> summaryLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }
}
