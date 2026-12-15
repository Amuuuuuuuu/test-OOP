package tn.civitrack;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Locale;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

@Tag("integration")
@Tag("database")
class DatabaseConnectionTest {

    @Test
    void connectsToCivitrackDatabaseAsCivitrackAppUser() throws SQLException {
        try (Connection conn = DatabaseTestSupport.getConnectionOrSkip()) {
            assertFalse(conn.isClosed(), "JDBC connection should be open");
            assertTrue(conn.isValid(2), "MySQL connection should be valid");

            conn.setReadOnly(true);

            DatabaseMetaData meta = conn.getMetaData();
            String productName = meta.getDatabaseProductName();
            assertNotNull(productName, "Database product name should not be null");
            assertTrue(
                productName.toLowerCase(Locale.ROOT).contains("mysql"),
                "Expected MySQL server, got: " + productName
            );

            try (Statement statement = conn.createStatement();
                 ResultSet result = statement.executeQuery(
                     "SELECT DATABASE(), CURRENT_USER(), USER(), VERSION()")) {

                assertTrue(result.next(), "Expected metadata row from read-only query");

                String databaseName = result.getString(1);
                String currentUser = result.getString(2);
                String sessionUser = result.getString(3);
                String version = result.getString(4);

                assertEquals("civitrack", databaseName, "Connected schema must be 'civitrack'");
                assertTrue(
                    DatabaseTestSupport.isExpectedMySqlUser(currentUser, "civitrack_app")
                        || DatabaseTestSupport.isExpectedMySqlUser(sessionUser, "civitrack_app"),
                    "Connected MySQL user must be 'civitrack_app', got CURRENT_USER()="
                        + currentUser + ", USER()=" + sessionUser
                );
                assertNotNull(version, "MySQL version should not be null");
                assertFalse(version.isBlank(), "MySQL version should not be blank");
            }
        }
    }
}
