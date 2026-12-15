package tn.civitrack.dao;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.sql.SQLException;
import java.sql.SQLInvalidAuthorizationSpecException;
import javax.net.ssl.SSLException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseConnectionClassificationTest {

    @Test
    void triggersH2FallbackOnlyOnGenuineMysqlServerUnavailability() {
        SQLException refused = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new ConnectException("Connection refused")
        );
        SQLException timeout = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new SocketTimeoutException("connect timed out")
        );
        SQLException linkDown = new SQLException("Communications link failure", "08S01");

        assertTrue(DatabaseConnection.isMySqlServerUnavailable(refused));
        assertTrue(DatabaseConnection.isMySqlServerUnavailable(timeout));
        assertTrue(DatabaseConnection.isMySqlServerUnavailable(linkDown));
    }

    @Test
    void refusesH2FallbackOnCredentialsUnknownDatabaseOrInvalidConfig() {
        SQLException badCredentials = new SQLInvalidAuthorizationSpecException(
            "Access denied for user 'civitrack_app'@'localhost' (using password: YES)",
            "28000",
            1045
        );
        SQLException accessDeniedDb = new SQLException(
            "Access denied for user 'civitrack_app'@'localhost' to database 'civitrack'",
            "42000",
            1044
        );
        SQLException unknownDatabase = new SQLException(
            "Unknown database 'civitrack_missing'",
            "42000",
            1049
        );
        SQLException badDriver = new SQLException(
            "No suitable driver found for jdbc:invalid://localhost/civitrack",
            "08001",
            0
        );
        SQLException badHost = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new UnknownHostException("invalid-host")
        );
        SQLException sslFailure = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new SSLException("SSL handshake failed")
        );

        assertFalse(DatabaseConnection.isMySqlServerUnavailable(badCredentials));
        assertFalse(DatabaseConnection.isMySqlServerUnavailable(accessDeniedDb));
        assertFalse(DatabaseConnection.isMySqlServerUnavailable(unknownDatabase));
        assertFalse(DatabaseConnection.isMySqlServerUnavailable(badDriver));
        assertFalse(DatabaseConnection.isMySqlServerUnavailable(badHost));
        assertFalse(DatabaseConnection.isMySqlServerUnavailable(sslFailure));
    }
}
