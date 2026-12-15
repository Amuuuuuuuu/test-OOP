package tn.civitrack;

import java.io.InputStream;
import java.util.List;
import javafx.application.Application;
import javafx.fxml.FXMLLoader;
import javafx.scene.Parent;
import javafx.scene.Scene;
import javafx.scene.image.Image;
import javafx.scene.text.Font;
import javafx.stage.Stage;
import tn.civitrack.presentation.shared.AppShellController;

public class CiviTrackApplication extends Application {
    private static final List<String> BUNDLED_FONTS = List.of(
        "/fonts/Lato-Regular.ttf",
        "/fonts/Lato-Bold.ttf",
        "/fonts/RedHatDisplay-Medium.ttf",
        "/fonts/RedHatDisplay-SemiBold.ttf",
        "/fonts/RedHatDisplay-Bold.ttf",
        "/fonts/RedHatMono-Medium.ttf",
        "/fonts/RedHatMono-Bold.ttf",
        "/fonts/MaterialSymbolsOutlined.ttf"
    );

    private AppShellController shellController;

    @Override
    public void start(Stage stage) throws Exception {
        loadBundledFonts();

        FXMLLoader loader = new FXMLLoader(getClass().getResource("/fxml/shared/AppShell.fxml"));
        Parent root = loader.load();
        this.shellController = loader.getController();

        Scene scene = new Scene(root, 1360, 840);
        scene.getStylesheets().addAll(
            getClass().getResource("/css/tokens.css").toExternalForm(),
            getClass().getResource("/css/civitrack.css").toExternalForm()
        );
        if (shellController != null) {
            shellController.bindResponsiveScene(scene);
        }

        try (InputStream logoStream = getClass().getResourceAsStream("/images/civitrack-logo.png")) {
            if (logoStream != null) {
                stage.getIcons().add(new Image(logoStream));
            }
        }

        stage.setTitle("CiviTrack — Signalement Urbain & Interventions");
        stage.setMinWidth(960);
        stage.setMinHeight(640);
        stage.setScene(scene);
        stage.show();
    }

    @Override
    public void stop() {
        if (shellController != null) {
            shellController.shutdown();
        }
    }

    private void loadBundledFonts() {
        for (String path : BUNDLED_FONTS) {
            try (InputStream is = getClass().getResourceAsStream(path)) {
                if (is != null) {
                    Font.loadFont(is, 14);
                }
            } catch (Exception ignored) {
            }
        }
    }

    public static void main(String[] args) {
        launch(args);
    }
}
