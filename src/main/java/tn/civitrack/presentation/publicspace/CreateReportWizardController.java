package tn.civitrack.presentation.publicspace;

import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Button;
import javafx.scene.control.CheckBox;
import javafx.scene.control.ComboBox;
import javafx.scene.control.Label;
import javafx.scene.control.TextArea;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.TypeProbleme;
import tn.civitrack.session.SessionContext;

public class CreateReportWizardController {
    private static final String BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @FXML private TextField titreField;
    @FXML private ComboBox<TypeProbleme> typeProblemeCombo;
    @FXML private TextArea descriptionArea;
    @FXML private ComboBox<ZoneItem> zoneCombo;
    @FXML private TextField adresseField;
    @FXML private TextField latitudeField;
    @FXML private TextField longitudeField;
    @FXML private CheckBox anonymeCheckBox;
    @FXML private ComboBox<String> qCirculationCombo;
    @FXML private ComboBox<String> qDangerCombo;
    @FXML private ComboBox<String> qProximiteCombo;
    @FXML private ComboBox<String> qEtendueCombo;
    @FXML private Button submitButton;
    @FXML private Label statusLabel;

    public record ZoneItem(long id, String label) {
        @Override public String toString() { return label; }
    }

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private UUID currentIdOperation = UUID.randomUUID();
    private String pendingCodeSuivi = generateSecureCodeSuivi();

    @FXML
    public void initialize() {
        typeProblemeCombo.setItems(FXCollections.observableArrayList(TypeProbleme.values()));
        qCirculationCombo.setItems(FXCollections.observableArrayList("AUCUN_IMPACT_MAJEUR", "RALENTISSEMENT", "VOIE_BLOQUEE"));
        qDangerCombo.setItems(FXCollections.observableArrayList("NON", "MODERE", "ELEVE"));
        qProximiteCombo.setItems(FXCollections.observableArrayList("NON", "AXE_PASSANT", "ZONE_SENSIBLE"));
        qEtendueCombo.setItems(FXCollections.observableArrayList("PONCTUELLE", "MOYENNE", "IMPORTANTE"));

        boolean isCitizen = "CITOYEN".equals(SessionContext.getInstance().getRole());
        anonymeCheckBox.setSelected(!isCitizen);
        if (!isCitizen) {
            anonymeCheckBox.setDisable(true);
        }

        apiClient.getZonesAsync()
            .thenAccept(zones -> Platform.runLater(() -> {
                var items = zones.stream()
                    .map(z -> new ZoneItem(z.getId(), z.getNom() + " (" + z.getTypeZone() + ")"))
                    .toList();
                zoneCombo.setItems(FXCollections.observableArrayList(items));
                if (!items.isEmpty()) zoneCombo.setValue(items.get(0));
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Impossible de charger les zones depuis le serveur."));
                return null;
            });
    }

    @FXML
    private void handleSubmit() {
        String titre = titreField.getText();
        String desc = descriptionArea.getText();
        TypeProbleme tp = typeProblemeCombo.getValue();
        ZoneItem zone = zoneCombo.getValue();
        if (titre == null || titre.isBlank() || desc == null || desc.isBlank() || tp == null || zone == null
            || qCirculationCombo.getValue() == null || qDangerCombo.getValue() == null
            || qProximiteCombo.getValue() == null || qEtendueCombo.getValue() == null) {
            statusLabel.setText("Tous les champs obligatoires et les 4 questions doivent être remplis.");
            return;
        }
        double lat;
        double lng;
        try {
            lat = Double.parseDouble(latitudeField.getText().trim());
            lng = Double.parseDouble(longitudeField.getText().trim());
        } catch (Exception e) {
            statusLabel.setText("Latitude et longitude numériques valides requises.");
            return;
        }
        boolean anon = anonymeCheckBox.isSelected();
        String secretCodeSnapshot = pendingCodeSuivi;
        List<Map<String, String>> reponses = List.of(
            Map.of("codeQuestion", "Q_CIRCULATION", "valeurReponse", qCirculationCombo.getValue()),
            Map.of("codeQuestion", "Q_DANGER_IMMEDIAT", "valeurReponse", qDangerCombo.getValue()),
            Map.of("codeQuestion", "Q_PROXIMITE_ETABLISSEMENT", "valeurReponse", qProximiteCombo.getValue()),
            Map.of("codeQuestion", "Q_ETENDUE", "valeurReponse", qEtendueCombo.getValue())
        );

        submitButton.setDisable(true);
        statusLabel.setText("Envoi en cours...");
        submitReport(
            titre.trim(), desc.trim(), tp.name(), lat, lng,
            adresseField.getText(), zone.id(), anon, reponses,
            sig -> {
                submitButton.setDisable(false);
                if (anon) {
                    statusLabel.setText("Signalement créé : " + sig.getReference()
                        + " | CODE SECRET (à noter immédiatement, affiché une seule fois) : " + secretCodeSnapshot);
                } else {
                    statusLabel.setText("Signalement créé : " + sig.getReference()
                        + " (Priorité suggérée : " + sig.getPrioriteSuggeree() + ")");
                }
            },
            err -> {
                submitButton.setDisable(false);
                statusLabel.setText("Échec : " + err);
            }
        );
    }

    public static String generateSecureCodeSuivi() {
        StringBuilder sb = new StringBuilder(20);
        for (int i = 0; i < 20; i++) {
            sb.append(BASE32.charAt(SECURE_RANDOM.nextInt(BASE32.length())));
        }
        return sb.toString();
    }

    public UUID getCurrentIdOperation() {
        return currentIdOperation;
    }

    public String getPendingCodeSuivi() {
        return pendingCodeSuivi;
    }

    public void resetAfterSuccess() {
        this.currentIdOperation = UUID.randomUUID();
        this.pendingCodeSuivi = generateSecureCodeSuivi();
    }

    public void submitReport(
        String titre,
        String description,
        String typeProbleme,
        double latitude,
        double longitude,
        String adresse,
        long idZone,
        boolean anonyme,
        List<Map<String, String>> reponses,
        java.util.function.Consumer<Signalement> onSuccess,
        java.util.function.Consumer<String> onError
    ) {
        Map<String, Object> payload = Map.ofEntries(
            Map.entry("idOperation", currentIdOperation.toString()),
            Map.entry("titre", titre),
            Map.entry("description", description),
            Map.entry("typeProbleme", typeProbleme),
            Map.entry("latitude", latitude),
            Map.entry("longitude", longitude),
            Map.entry("adresse", adresse != null ? adresse : ""),
            Map.entry("idZone", idZone),
            Map.entry("creeAnonymement", anonyme),
            Map.entry("codeSuivi", anonyme ? pendingCodeSuivi : ""),
            Map.entry("reponsesQuestionnaire", reponses)
        );
        apiClient.createSignalementAsync(payload)
            .thenAccept(sig -> Platform.runLater(() -> {
                resetAfterSuccess();
                onSuccess.accept(sig);
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> onError.accept(ex.getCause() != null ? ex.getCause().getMessage() : ex.getMessage()));
                return null;
            });
    }
}
