package tn.civitrack.config;

import java.nio.file.Path;

public final class DatabaseConfig {
    private DatabaseConfig() {}

    public static String getUrl() {
        String prop = System.getProperty("civitrack.db.url");
        if (prop != null && !prop.isBlank()) {
            return prop.trim();
        }
        String url = System.getenv("CIVITRACK_DB_URL");
        return (url != null && !url.isBlank())
            ? url.trim()
            : "jdbc:mysql://localhost:3306/civitrack?useSSL=true&serverTimezone=UTC";
    }

    public static String getUser() {
        String prop = System.getProperty("civitrack.db.user");
        if (prop != null && !prop.isBlank()) {
            return prop.trim();
        }
        String user = System.getenv("CIVITRACK_DB_USER");
        return (user != null && !user.isBlank()) ? user.trim() : "civitrack_app";
    }

    public static String getPassword() {
        String prop = System.getProperty("civitrack.db.password");
        if (prop != null) {
            return prop;
        }
        String pw = System.getenv("CIVITRACK_DB_PASSWORD");
        return pw != null ? pw : "";
    }

    public static Path getH2DatabaseFileBase() {
        String prop = System.getProperty("civitrack.h2.path");
        if (prop != null && !prop.isBlank()) {
            return Path.of(prop.trim()).toAbsolutePath();
        }
        String env = System.getenv("CIVITRACK_H2_PATH");
        if (env != null && !env.isBlank()) {
            return Path.of(env.trim()).toAbsolutePath();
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

