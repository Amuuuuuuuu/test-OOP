package tn.civitrack.presentation.admin;

import java.util.Map;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;

public class GlobalStatsController {
    @FXML private Label summaryLabel;
    @FXML private ListView<String> parTypeListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadStats();
    }

    @FXML
    public void loadStats() {
        apiClient.getAdminStatsAsync()
            .thenAccept(stats -> Platform.runLater(() -> {
                summaryLabel.setText("Total : " + stats.getOrDefault("total", 0)
                    + " | En attente : " + stats.getOrDefault("enAttenteValidation", 0)
                    + " | En cours : " + stats.getOrDefault("enCoursTraitement", 0)
                    + " | Résolus : " + stats.getOrDefault("resolus", 0));
                Object rawMap = stats.get("parType");
                if (rawMap instanceof Map<?, ?> parType) {
                    parTypeListView.setItems(FXCollections.observableArrayList(
                        parType.entrySet().stream()
                            .map(e -> e.getKey() + " : " + e.getValue())
                            .toList()
                    ));
                }
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> summaryLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }
}
