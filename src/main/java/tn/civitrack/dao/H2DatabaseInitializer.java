package tn.civitrack.dao;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Initializes the local embedded H2 fallback database on first launch without
 * ever wiping or overwriting existing user data on subsequent runs.
 */
final class H2DatabaseInitializer {
    private static final String SCHEMA_RESOURCE = "/db/h2/01_CiviTrack_Schema_H2.sql";

    private H2DatabaseInitializer() {}

    static void initializeIfNeeded(Connection conn) throws SQLException {
        boolean previousAutoCommit = conn.getAutoCommit();
        try {
            conn.setAutoCommit(true);
            applySchema(conn);

            conn.setAutoCommit(false);
            if (isDatabaseEmpty(conn) || DevelopmentSeeder.isDevelopmentSeedingEnabled()) {
                DevelopmentSeeder.seedIfMissing(conn);
            }
            conn.commit();
        } catch (SQLException | RuntimeException ex) {
            try {
                if (!conn.getAutoCommit()) {
                    conn.rollback();
                }
            } catch (SQLException rollbackEx) {
                ex.addSuppressed(rollbackEx);
            }
            throw ex;
        } finally {
            try {
                conn.setAutoCommit(previousAutoCommit);
            } catch (SQLException ignored) {
            }
        }
    }

    private static void applySchema(Connection conn) throws SQLException {
        String script = loadSchemaScript();
        StringBuilder current = new StringBuilder();
        try (Statement st = conn.createStatement()) {
            for (String line : script.split("\n")) {
                String trimmed = line.trim();
                if (trimmed.isEmpty() || trimmed.startsWith("--")) {
                    continue;
                }
                current.append(line).append('\n');
                if (trimmed.endsWith(";")) {
                    String sql = current.toString().trim();
                    if (sql.endsWith(";")) {
                        sql = sql.substring(0, sql.length() - 1);
                    }
                    if (!sql.isBlank()) {
                        st.execute(sql);
                    }
                    current.setLength(0);
                }
            }
            String trailing = current.toString().trim();
            if (!trailing.isBlank()) {
                st.execute(trailing);
            }
        }
    }

    private static String loadSchemaScript() throws SQLException {
        try (InputStream is = H2DatabaseInitializer.class.getResourceAsStream(SCHEMA_RESOURCE)) {
            if (is == null) {
                throw new SQLException("H2 schema resource not found: " + SCHEMA_RESOURCE);
            }
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line).append('\n');
                }
                return sb.toString();
            }
        } catch (IOException ioe) {
            throw new SQLException("Unable to read H2 schema resource: " + ioe.getMessage(), ioe);
        }
    }

    private static boolean isDatabaseEmpty(Connection conn) throws SQLException {
        return countRows(conn, "zone_geographique") == 0
            && countRows(conn, "service") == 0
            && countRows(conn, "utilisateur") == 0;
    }

    private static long countRows(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            return rs.next() ? rs.getLong(1) : 0L;
        }
    }
}
