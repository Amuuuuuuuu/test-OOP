package tn.civitrack.backend;

import java.io.IOException;

public final class CiviTrackBackendMain {
    private CiviTrackBackendMain() {}

    public static void main(String[] args) throws IOException {
        CiviTrackHttpServer.main(args);
    }
}
