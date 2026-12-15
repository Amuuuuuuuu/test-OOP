package tn.civitrack;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.sql.SQLException;
import java.sql.SQLInvalidAuthorizationSpecException;
import javax.net.ssl.SSLException;
import org.junit.jupiter.api.Test;
import org.opentest4j.TestAbortedException;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseTestSupportTest {

    @Test
    void skipsWhenMysqlServerIsUnavailableRefusedOrTimedOut() {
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

        assertTrue(DatabaseTestSupport.isServerUnavailable(refused));
        assertTrue(DatabaseTestSupport.isServerUnavailable(timeout));
        assertTrue(DatabaseTestSupport.isServerUnavailable(linkDown));

        assertThrows(TestAbortedException.class, () ->
            DatabaseTestSupport.getConnectionOrSkip(() -> {
                throw refused;
            })
        );
        assertThrows(TestAbortedException.class, () ->
            DatabaseTestSupport.getConnectionOrSkip(() -> {
                throw timeout;
            })
        );
    }

    @Test
    void failsInsteadOfSkippingOnAuthAccessUnknownDbOrConfigErrors() {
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
        SQLException badDriverUrl = new SQLException(
            "No suitable driver found for jdbc:invalid://localhost/civitrack",
            "08001",
            0
        );
        SQLException badHost = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new UnknownHostException("invalid-db-host")
        );
        SQLException sslError = new SQLException(
            "Communications link failure",
            "08S01",
            0,
            new SSLException("SSL handshake failed")
        );

        assertFalse(DatabaseTestSupport.isServerUnavailable(badCredentials));
        assertFalse(DatabaseTestSupport.isServerUnavailable(accessDeniedDb));
        assertFalse(DatabaseTestSupport.isServerUnavailable(unknownDatabase));
        assertFalse(DatabaseTestSupport.isServerUnavailable(badDriverUrl));
        assertFalse(DatabaseTestSupport.isServerUnavailable(badHost));
        assertFalse(DatabaseTestSupport.isServerUnavailable(sslError));

        assertThrows(SQLInvalidAuthorizationSpecException.class, () ->
            DatabaseTestSupport.getConnectionOrSkip(() -> {
                throw badCredentials;
            })
        );
        assertThrows(SQLException.class, () ->
            DatabaseTestSupport.getConnectionOrSkip(() -> {
                throw unknownDatabase;
            })
        );
        assertThrows(SQLException.class, () ->
            DatabaseTestSupport.getConnectionOrSkip(() -> {
                throw badDriverUrl;
            })
        );
    }

    @Test
    void extractsMysqlAccountUsernameFromHostQualifiedFormats() {
        assertTrue(DatabaseTestSupport.isExpectedMySqlUser("civitrack_app@localhost", "civitrack_app"));
        assertTrue(DatabaseTestSupport.isExpectedMySqlUser("civitrack_app@%", "civitrack_app"));
        assertTrue(DatabaseTestSupport.isExpectedMySqlUser("civitrack_app", "civitrack_app"));
        assertFalse(DatabaseTestSupport.isExpectedMySqlUser("root@localhost", "civitrack_app"));
        assertFalse(DatabaseTestSupport.isExpectedMySqlUser(null, "civitrack_app"));
    }
}
