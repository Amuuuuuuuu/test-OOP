package tn.civitrack.config;

import java.time.Duration;

public final class AppConfig {
    private AppConfig() {}

    public static String getBackendBaseUrl() {
        String env = System.getenv("CIVITRACK_API_URL");
        if (env != null && !env.isBlank()) {
            return env.endsWith("/") ? env.substring(0, env.length() - 1) : env;
        }
        return "http://localhost:" + getBackendPort();
    }

    public static int getBackendPort() {
        String env = System.getenv("CIVITRACK_HTTP_PORT");
        if (env != null && !env.isBlank()) {
            try {
                return Integer.parseInt(env.trim());
            } catch (NumberFormatException ignored) {
            }
        }
        return 8080;
    }

    public static String getPrivateStorageDir() {
        String env = System.getenv("CIVITRACK_STORAGE_DIR");
        return (env != null && !env.isBlank()) ? env : "./private-storage";
    }

    public static Duration getHttpTimeout() {
        return Duration.ofSeconds(15);
    }
}
