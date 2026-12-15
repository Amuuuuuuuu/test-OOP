package tn.civitrack.presentation.admin;

import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;

public class ZonesManagementController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> zonesListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadZones();
    }

    @FXML
    public void loadZones() {
        apiClient.getZonesAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                zonesListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(z -> "#" + z.getId() + " — " + z.getNom()
                            + " [" + z.getTypeZone() + "]"
                            + (z.getZoneParent() != null ? " ← Parent: " + z.getZoneParent().getNom() : "")
                            + (z.getCodePostal() != null ? " (" + z.getCodePostal() + ")" : ""))
                        .toList()
                ));
                statusLabel.setText(list.size() + " zone(s) chargée(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }
}
