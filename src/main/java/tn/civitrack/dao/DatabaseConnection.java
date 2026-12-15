package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import tn.civitrack.config.DatabaseConfig;

public final class DatabaseConnection {
    private DatabaseConnection() {}

    public static Connection getConnection() throws SQLException {
        return DriverManager.getConnection(
            DatabaseConfig.getUrl(),
            DatabaseConfig.getUser(),
            DatabaseConfig.getPassword()
        );
    }
}
