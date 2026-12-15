package tn.civitrack.presentation.shared;

import java.util.List;
import javafx.application.Platform;
import javafx.collections.FXCollections;
import javafx.fxml.FXML;
import javafx.scene.control.Label;
import javafx.scene.control.ListView;
import tn.civitrack.client.CiviTrackApiClient;
import tn.civitrack.model.Notification;

public class NotificationsController {
    @FXML private Label statusLabel;
    @FXML private ListView<String> notificationsListView;

    private final CiviTrackApiClient apiClient = new CiviTrackApiClient();
    private List<Notification> notifications = List.of();

    @FXML
    public void initialize() {
        loadNotifications();
    }

    @FXML
    public void loadNotifications() {
        statusLabel.setText("Chargement des notifications...");
        apiClient.getNotificationsAsync()
            .thenAccept(list -> Platform.runLater(() -> {
                notifications = list;
                notificationsListView.setItems(FXCollections.observableArrayList(
                    list.stream()
                        .map(n -> (n.estLue() ? "[LUE] " : "[NON LUE] ") + n.getTitre() + " — " + n.getContenu())
                        .toList()
                ));
                long unread = list.stream().filter(n -> !n.estLue()).count();
                statusLabel.setText(list.size() + " notification(s), " + unread + " non lue(s)");
            }))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }

    @FXML
    private void handleMarkRead() {
        int idx = notificationsListView.getSelectionModel().getSelectedIndex();
        if (idx < 0 || idx >= notifications.size()) {
            statusLabel.setText("Sélectionnez une notification.");
            return;
        }
        Notification n = notifications.get(idx);
        apiClient.marquerNotificationLueAsync(n.getId())
            .thenAccept(r -> Platform.runLater(this::loadNotifications))
            .exceptionally(ex -> {
                Platform.runLater(() -> statusLabel.setText("Erreur : " + ex.getMessage()));
                return null;
            });
    }
}
