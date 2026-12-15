package tn.civitrack.presentation.publicspace;

import java.util.Map;
import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.PasswordField;
import javafx.scene.control.TextField;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.navigation.Route;
import tn.civitrack.session.SessionContext;

public class RegisterController {
    @FXML private TextField nomField;
    @FXML private TextField prenomField;
    @FXML private TextField emailField;
    @FXML private TextField telephoneField;
    @FXML private TextField adresseField;
    @FXML private PasswordField passwordField;
    @FXML private Button registerButton;
    @FXML private Label errorLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    private void handleRegister() {
        String nom = nomField.getText();
        String prenom = prenomField.getText();
        String email = emailField.getText();
        String password = passwordField.getText();
        if (isBlank(nom) || isBlank(prenom) || isBlank(email) || isBlank(password)) {
            showError("Nom, prénom, email et mot de passe sont obligatoires.");
            return;
        }
        registerButton.setDisable(true);
        hideError();
        Map<String, Object> payload = Map.of(
            "nom", nom.trim(),
            "prenom", prenom.trim(),
            "email", email.trim(),
            "telephone", telephoneField.getText() != null ? telephoneField.getText().trim() : "",
            "adresse", adresseField.getText() != null ? adresseField.getText().trim() : "",
            "password", password
        );
        apiClient.registerCitoyenAsync(payload)
            .thenAccept(res -> Platform.runLater(() -> {
                String token = String.valueOf(res.get("token"));
                String role = String.valueOf(res.get("role"));
                @SuppressWarnings("unchecked")
                Map<String, Object> userMap = (Map<String, Object>) res.get("user");
                long userId = userMap != null && userMap.get("id") != null
                    ? Long.parseLong(String.valueOf(userMap.get("id")))
                    : 0L;
                SessionContext.getInstance().setAuthenticated(token, userId, role, prenom.trim() + " " + nom.trim(), email.trim());
                registerButton.setDisable(false);
                SessionContext.getInstance().navigateTo(Route.CITIZEN_DASHBOARD);
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> {
                    showError(ex.getCause() != null ? ex.getCause().getMessage() : "Inscription échouée");
                    registerButton.setDisable(false);
                });
                return null;
            });
    }

    @FXML
    private void handleBackToLogin() {
        SessionContext.getInstance().navigateTo(Route.LOGIN);
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    private void showError(String msg) {
        errorLabel.setText(msg);
        errorLabel.setVisible(true);
        errorLabel.setManaged(true);
    }

    private void hideError() {
        errorLabel.setVisible(false);
        errorLabel.setManaged(false);
    }
}
