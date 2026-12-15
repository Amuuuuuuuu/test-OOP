package tn.civitrack.presentation.admin;

import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;

public class AgentsManagementController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> agentsListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadAgents();
    }

    @FXML
    public void loadAgents() {
        apiClient.getAgentsAdminAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                agentsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(a -> a.getMatricule() + " — " + a.getPrenom() + " " + a.getNom()
                            + " (" + a.getEmail() + ") | Service #" + a.getIdService()
                            + (a.isActif() ? " [ACTIF]" : " [INACTIF]"))
                        .toList()
                ));
                statusLabel.setText(list.size() + " agent(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }
}
