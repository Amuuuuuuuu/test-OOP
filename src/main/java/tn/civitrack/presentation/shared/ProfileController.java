package tn.civitrack.presentation.shared;

import javafx.application.Platform;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.session.SessionContext;

public class ProfileController {
    @FXML private Label nameLabel;
    @FXML private Label roleLabel;
    @FXML private Label emailLabel;
    @FXML private Label extraLabel;
    @FXML private Label statusLabel;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();

    @FXML
    public void initialize() {
        SessionContext ctx = SessionContext.getInstance();
        nameLabel.setText(ctx.getDisplayName());
        roleLabel.setText("Rôle : " + ctx.getRole());
        emailLabel.setText("Email : " + ctx.getEmail());

        apiClient.getProfileAsync()
            .thenAccept(user -> Platform.runLater(() -> {
                nameLabel.setText(user.get("prenom") + " " + user.get("nom"));
                emailLabel.setText("Email : " + user.get("email"));
                String tel = user.get("telephone") != null ? String.valueOf(user.get("telephone")) : "-";
                StringBuilder sb = new StringBuilder("Téléphone : ").append(tel);
                if (user.containsKey("points")) {
                    sb.append(" | Points : ").append(user.get("points"));
                }
                if (user.containsKey("matricule") && user.get("matricule") != null) {
                    sb.append(" | Matricule : ").append(user.get("matricule"));
                }
                extraLabel.setText(sb.toString());
                statusLabel.setText("Session active (en mémoire uniquement, aucun identifiant stocké localement).");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Profil local de session affiché (serveur : " + ex.getMessage() + ")"));
                return null;
            });
    }
}
