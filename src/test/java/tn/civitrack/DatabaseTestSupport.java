package tn.civitrack;

import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.SQLInvalidAuthorizationSpecException;
import java.sql.SQLSyntaxErrorException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import javax.net.ssl.SSLException;
import org.junit.jupiter.api.Assumptions;
import tn.civitrack.dao.DatabaseConnection;

/**
 * Shared helper for database integration tests.
 * Distinguishes genuine MySQL server unavailability (skipped via JUnit 5 Assumptions)
 * from authentication, database, or configuration errors (which must fail the test).
 */
final class DatabaseTestSupport {

    private static final Set<Integer> NON_SKIPPABLE_MYSQL_ERROR_CODES = Set.of(
        1044, // ER_DBACCESS_DENIED_ERROR
        1045, // ER_ACCESS_DENIED_ERROR (bad username/password)
        1049, // ER_BAD_DB_ERROR (unknown database)
        1130, // ER_HOST_NOT_PRIVILEGED
        1251, // ER_NOT_SUPPORTED_AUTH_MODE
        1698, // ER_ACCESS_DENIED_NO_PASSWORD_ERROR
        2059  // Authentication plugin could not be loaded
    );

    private DatabaseTestSupport() {}

    @FunctionalInterface
    interface ConnectionSupplier {
        Connection open() throws SQLException;
    }

    static Connection getConnectionOrSkip() throws SQLException {
        return getConnectionOrSkip(DatabaseConnection::getMySqlConnection);
    }

    static Connection getConnectionOrSkip(ConnectionSupplier supplier) throws SQLException {
        try {
            return supplier.open();
        } catch (SQLException ex) {
            if (isServerUnavailable(ex)) {
                Assumptions.assumeTrue(
                    false,
                    "MySQL server unavailable — skipping database integration test: "
                        + ex.getMessage()
                );
            }
            throw ex;
        }
    }

    static boolean isServerUnavailable(SQLException ex) {
        if (ex == null) {
            return false;
        }

        List<Throwable> chain = collectThrowableChain(ex);

        // First pass: reject any authentication, authorization, database, driver, or config error.
        for (Throwable t : chain) {
            if (isConfigurationOrAuthFailure(t)) {
                return false;
            }
        }

        // Second pass: skip only when a genuine transport/server unavailability is present.
        for (Throwable t : chain) {
            if (t instanceof ConnectException
                || t instanceof SocketTimeoutException
                || t instanceof NoRouteToHostException) {
                return true;
            }
            if (t instanceof SocketException && !(t instanceof SSLException)) {
                String msg = safeLower(t.getMessage());
                if (msg.contains("connection refused")
                    || msg.contains("timed out")
                    || msg.contains("unreachable")
                    || msg.contains("connection reset")) {
                    return true;
                }
            }
            if (t instanceof SQLException sqlEx) {
                String state = sqlEx.getSQLState();
                String msg = safeLower(sqlEx.getMessage());
                if ("08S01".equals(state)
                    && (msg.contains("communications link failure")
                        || msg.contains("connection refused")
                        || msg.contains("timed out"))) {
                    return true;
                }
            }
        }

        return false;
    }

    static boolean isExpectedMySqlUser(String mysqlAccount, String expectedUsername) {
        if (mysqlAccount == null || expectedUsername == null) {
            return false;
        }
        String trimmed = mysqlAccount.trim();
        int atIdx = trimmed.indexOf('@');
        String userPart = atIdx >= 0 ? trimmed.substring(0, atIdx) : trimmed;
        return expectedUsername.equals(userPart);
    }

    private static boolean isConfigurationOrAuthFailure(Throwable t) {
        if (t instanceof SQLInvalidAuthorizationSpecException
            || t instanceof SQLSyntaxErrorException
            || t instanceof SSLException
            || t instanceof UnknownHostException) {
            return true;
        }

        if (t instanceof SQLException sqlEx) {
            if (NON_SKIPPABLE_MYSQL_ERROR_CODES.contains(sqlEx.getErrorCode())) {
                return true;
            }
            String state = sqlEx.getSQLState();
            if (state != null && (state.startsWith("28") || state.startsWith("42"))) {
                return true;
            }
        }

        String msg = safeLower(t.getMessage());
        return msg.contains("no suitable driver")
            || msg.contains("cannot load connection class")
            || msg.contains("malformed")
            || msg.contains("access denied")
            || msg.contains("unknown database");
    }

    private static List<Throwable> collectThrowableChain(Throwable root) {
        List<Throwable> result = new ArrayList<>();
        Set<Throwable> visited = Collections.newSetFromMap(new IdentityHashMap<>());
        List<Throwable> queue = new ArrayList<>();
        queue.add(root);

        for (int i = 0; i < queue.size(); i++) {
            Throwable current = queue.get(i);
            if (current == null || !visited.add(current)) {
                continue;
            }
            result.add(current);
            if (current.getCause() != null) {
                queue.add(current.getCause());
            }
            if (current instanceof SQLException sqlEx && sqlEx.getNextException() != null) {
                queue.add(sqlEx.getNextException());
            }
        }
        return result;
    }

    private static String safeLower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }
}
