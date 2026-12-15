package tn.civitrack.config;

public final class DatabaseConfig {
    private DatabaseConfig() {}

    public static String getUrl() {
        String url = System.getenv("CIVITRACK_DB_URL");
        return (url != null && !url.isBlank())
            ? url
            : "jdbc:mysql://localhost:3306/civitrack?useSSL=true&serverTimezone=UTC";
    }

    public static String getUser() {
        String user = System.getenv("CIVITRACK_DB_USER");
        return (user != null && !user.isBlank()) ? user : "civitrack_app";
    }

    public static String getPassword() {
        String pw = System.getenv("CIVITRACK_DB_PASSWORD");
        return pw != null ? pw : "";
    }
}
