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

public class LoginController {
    @FXML private TextField emailField;
    @FXML private PasswordField passwordField;
    @FXML private Button loginButton;
    @FXML private Label errorLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    private void handleLogin() {
        String email = emailField.getText();
        String password = passwordField.getText();
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            showError("Email et mot de passe obligatoires.");
            return;
        }
        loginButton.setDisable(true);
        hideError();
        apiClient.loginAsync(email.trim(), password)
            .thenAccept(res -> Platform.runLater(() -> {
                String token = String.valueOf(res.get("token"));
                String role = String.valueOf(res.get("role"));
                @SuppressWarnings("unchecked")
                Map<String, Object> userMap = (Map<String, Object>) res.get("user");
                long userId = userMap != null && userMap.get("id") != null
                    ? Long.parseLong(String.valueOf(userMap.get("id")))
                    : 0L;
                String displayName = userMap != null
                    ? (userMap.get("prenom") + " " + userMap.get("nom"))
                    : email.trim();
                String userEmail = userMap != null && userMap.get("email") != null
                    ? String.valueOf(userMap.get("email"))
                    : email.trim();
                SessionContext.getInstance().setAuthenticated(token, userId, role, displayName, userEmail);
                loginButton.setDisable(false);
                SessionContext.getInstance().navigateTo(SessionContext.getInstance().defaultDashboardForRole());
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> {
                    showError(ex.getCause() != null ? ex.getCause().getMessage() : "Connexion échouée");
                    loginButton.setDisable(false);
                });
                return null;
            });
    }

    @FXML
    private void handleGoToRegister() {
        SessionContext.getInstance().navigateTo(Route.REGISTER);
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
