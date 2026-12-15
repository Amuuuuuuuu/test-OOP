package tn.civitrack.config;

import java.time.Duration;

public final class AppConfig {
    private AppConfig() {}

    public static String getBackendBaseUrl() {
        String env = EnvLoader.get("civitrack.api.url", "CIVITRACK_API_URL");
        if (env != null && !env.isBlank()) {
            return env.endsWith("/") ? env.substring(0, env.length() - 1) : env;
        }
        return "http://localhost:" + getBackendPort();
    }

    public static int getBackendPort() {
        String env = EnvLoader.get("civitrack.http.port", "CIVITRACK_HTTP_PORT");
        if (env != null && !env.isBlank()) {
            try {
                return Integer.parseInt(env.trim());
            } catch (NumberFormatException ignored) {
            }
        }
        return 8080;
    }

    public static String getPrivateStorageDir() {
        String env = EnvLoader.get("civitrack.storage.dir", "CIVITRACK_STORAGE_DIR");
        return (env != null && !env.isBlank()) ? env : "./private-storage";
    }

    public static Duration getHttpTimeout() {
        return Duration.ofSeconds(15);
    }
}
