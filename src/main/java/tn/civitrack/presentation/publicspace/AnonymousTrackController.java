package tn.civitrack.presentation.publicspace;

import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;

public class AnonymousTrackController {
    @FXML private TextField referenceField;
    @FXML private PasswordField codeSuiviField;
    @FXML private Label resultLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    private void handleTrack() {
        String ref = referenceField.getText();
        String code = codeSuiviField.getText();
        if (ref == null || ref.isBlank() || code == null || code.isBlank()) {
            resultLabel.setText("Référence et code de suivi obligatoires.");
            return;
        }
        resultLabel.setText("Vérification en cours...");
        apiClient.trackAnonymousAsync(ref.trim(), code.trim())
            .thenAccept(s -> Platform.runLater(() ->
                resultLabel.setText(s.getReference() + " : " + s.getTitre() + " — Statut : " + s.getStatut().getLibelle())
            ))
            .exceptionally(ex -> {
                Platform.runLater(() -> resultLabel.setText("Échec : " + ex.getMessage()));
                return null;
            });
    }
}
