package tn.civitrack.presentation.admin;

import java.util.Map;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;

public class ServicesManagementController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> servicesListView;
    @FXML private TextField nomField;
    @FXML private TextField emailField;
    @FXML private TextField telField;
    @FXML private TextArea descArea;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        loadServices();
    }

    @FXML
    public void loadServices() {
        apiClient.getServicesAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                servicesListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(s -> "#" + s.getId() + " — " + s.getNom()
                            + (s.isActif() ? " [ACTIF]" : " [INACTIF]")
                            + " | Compétences: " + s.getCompetences().size()
                            + " | Zones: " + s.getZoneIds().size())
                        .toList()
                ));
                statusLabel.setText(list.size() + " service(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleCreateService() {
        String nom = nomField.getText();
        if (nom == null || nom.isBlank()) {
            statusLabel.setText("Le nom du service est obligatoire.");
            return;
        }
        apiClient.createServiceAdminAsync(Map.of(
            "nom", nom.trim(),
            "email", emailField.getText() != null ? emailField.getText().trim() : "",
            "telephone", telField.getText() != null ? telField.getText().trim() : "",
            "description", descArea.getText() != null ? descArea.getText().trim() : ""
        ))
            .thenAccept(s -> Platform.runLater(() -> {
                nomField.clear();
                emailField.clear();
                telField.clear();
                descArea.clear();
                loadServices();
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec création : " + ex.getMessage()));
                return null;
            });
    }
}
