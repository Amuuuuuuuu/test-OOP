package tn.civitrack.presentation.publicspace;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import javafx.scene.web.WebView;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class PublicMapController {
    @FXML private ComboBox<String> statutFilterCombo;
    @FXML private WebView mapWebView;
    @FXML private Label statusLabel;
    @FXML private ListView<String> reportsListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Signalement> displayedReports = List.of();

    @FXML
    public void initialize() {
        statutFilterCombo.setItems(FXCollections.observableArrayList(
            "TOUS",
            StatutSignalement.VALIDE.name(),
            StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT.name(),
            StatutSignalement.INTERVENTION_PROGRAMMEE.name(),
            StatutSignalement.EN_COURS_INTERVENTION.name(),
            StatutSignalement.RESOLU.name()
        ));
        statutFilterCombo.setValue("TOUS");
        initLeafletMap();
        loadPublicReports();
    }

    private void initLeafletMap() {
        String html = """
            <!doctype html>
            <html>
            <head>
              <meta charset="utf-8"/>
              <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
              <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
              <style>html, body, #map { height: 100%; margin: 0; }</style>
            </head>
            <body>
              <div id="map"></div>
              <script>
                const map = L.map('map').setView([36.8065, 10.1815], 12);
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                  attribution: '&copy; OpenStreetMap contributors'
                }).addTo(map);
              </script>
            </body>
            </html>
            """;
        mapWebView.getEngine().loadContent(html);
    }

    @FXML
    public void loadPublicReports() {
        statusLabel.setText("Chargement depuis le Backend...");
        apiClient.getPublicSignalementsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                String filter = statutFilterCombo.getValue();
                displayedReports = list.stream()
                    .filter(s -> s.getStatut().isVisibleCartePublique())
                    .filter(s -> "TOUS".equals(filter) || s.getStatut().name().equals(filter))
                    .toList();
                var labels = displayedReports.stream()
                    .map(s -> s.getReference() + " — " + s.getTitre() + " [" + s.getStatut().getLibelle() + "]")
                    .toList();
                reportsListView.setItems(FXCollections.observableArrayList(labels));
                statusLabel.setText(displayedReports.size() + " signalement(s) public(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Backend indisponible : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void openSelectedDetail() {
        int idx = reportsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= displayedReports.size()) {
            statusLabel.setText("Sélectionnez un signalement dans la liste.");
            return;
        }
        SessionContext.getInstance().setSelectedSignalement(displayedReports.get(idx));
        SessionContext.getInstance().navigateTo(Route.PUBLIC_REPORT_DETAIL);
    }
}
