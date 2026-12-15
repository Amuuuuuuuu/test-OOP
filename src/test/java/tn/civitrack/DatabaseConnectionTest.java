package tn.civitrack;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import tn.civitrack.dao.DatabaseConnection;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseConnectionTest {

    @Test
    void connectsAndQueriesMetadataWhenMySqlIsReachable() throws SQLException {
        Connection connection;
        try {
            connection = DatabaseConnection.getConnection();
        } catch (SQLException ex) {
            Assumptions.assumeTrue(
                false,
                "MySQL not reachable — skipping live DB connection test: " + ex.getMessage()
            );
            return;
        }

        try (Connection conn = connection;
             Statement statement = conn.createStatement();
             ResultSet result = statement.executeQuery(
                 "SELECT DATABASE(), CURRENT_USER(), VERSION()")) {

            assertFalse(conn.isClosed());
            assertTrue(conn.isValid(2));

            DatabaseMetaData meta = conn.getMetaData();
            assertNotNull(meta.getDatabaseProductName());
            assertFalse(meta.getDatabaseProductName().isBlank());
            assertNotNull(meta.getDatabaseProductVersion());

            assertTrue(result.next(), "Expected metadata row from MySQL");
            assertNotNull(result.getString(2));
            assertNotNull(result.getString(3));
        }
    }
}

