package tn.civitrack.presentation.agent;

import java.util.List;
import java.util.Map;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.control.TextArea;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class ServiceReportsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> reportsListView;
    @FXML private TextField equipeField;
    @FXML private TextField dureeField;
    @FXML private TextField dateProgField;
    @FXML private TextArea observationField;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Signalement> reports = List.of();

    @FXML
    public void initialize() {
        loadReports();
    }

    @FXML
    public void loadReports() {
        apiClient.getServiceSignalementsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                reports = list;
                reportsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(s -> s.getReference() + " — " + s.getTitre() + " [" + s.getStatut().getLibelle() + "]")
                        .toList()
                ));
                statusLabel.setText(list.size() + " dossier(s) affecté(s) à votre service");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleProgramIntervention() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= reports.size()) {
            statusLabel.setText("Sélectionnez d'abord un signalement.");
            return;
        }
        int duree;
        try {
            duree = Integer.parseInt(dureeField.getText().trim());
        } catch (Exception e) {
            statusLabel.setText("Durée estimée (minutes) invalide.");
            return;
        }
        Signalement sig = reports.get(idx);
        Map<String, Object> payload = Map.of(
            "idSignalement", sig.getId(),
            "nomEquipe", equipeField.getText() != null ? equipeField.getText().trim() : "Équipe Terrain",
            "dureeEstimee", duree,
            "dateProgrammation", dateProgField.getText() != null ? dateProgField.getText().trim() : "",
            "observation", observationField.getText() != null ? observationField.getText().trim() : ""
        );
        apiClient.programmerInterventionAsync(payload)
            .thenAccept(inter -> Platform.runLater(() -> {
                SessionContext.getInstance().setSelectedIntervention(inter);
                SessionContext.getInstance().navigateTo(Route.INTERVENTIONS);
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Échec programmation : " + ex.getMessage()));
                return null;
            });
    }
}
