package tn.civitrack.config;

import java.nio.file.Path;

public final class DatabaseConfig {
    private DatabaseConfig() {}

    public static String getUrl() {
        String url = EnvLoader.get("civitrack.db.url", "CIVITRACK_DB_URL");
        return (url != null && !url.isBlank())
            ? url
            : "jdbc:mysql://localhost:3306/civitrack?useSSL=true&serverTimezone=UTC";
    }

    public static String getUser() {
        String user = EnvLoader.get("civitrack.db.user", "CIVITRACK_DB_USER");
        return (user != null && !user.isBlank()) ? user : "civitrack_app";
    }

    public static String getPassword() {
        String pw = EnvLoader.getRaw("civitrack.db.password", "CIVITRACK_DB_PASSWORD");
        return pw != null ? pw : "";
    }

    public static Path getH2DatabaseFileBase() {
        String env = EnvLoader.get("civitrack.h2.path", "CIVITRACK_H2_PATH");
        if (env != null && !env.isBlank()) {
            return Path.of(env).toAbsolutePath();
        }
        return Path.of(System.getProperty("user.home"), ".civitrack", "data", "civitrack")
            .toAbsolutePath();
    }

    public static String getH2Url() {
        String normalizedPath = getH2DatabaseFileBase().toString().replace('\\', '/');
        return "jdbc:h2:file:" + normalizedPath + ";MODE=MySQL;DB_CLOSE_DELAY=-1";
    }

    public static String getH2User() {
        return "sa";
    }

    public static String getH2Password() {
        return "";
    }
}

