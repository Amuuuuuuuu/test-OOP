package tn.civitrack.dao;

import java.io.IOException;
import java.net.ConnectException;
import java.net.NoRouteToHostException;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.UnknownHostException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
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
import tn.civitrack.config.DatabaseConfig;

public final class DatabaseConnection {
    public enum DatabaseMode {
        MYSQL,
        H2
    }

    public static final String H2_EVALUATION_LABEL = "Evaluation Mode – Local H2 Database";

    private static final Set<Integer> NON_FALLBACK_MYSQL_ERROR_CODES = Set.of(
        1044, // ER_DBACCESS_DENIED_ERROR
        1045, // ER_ACCESS_DENIED_ERROR (wrong username/password)
        1049, // ER_BAD_DB_ERROR (unknown database)
        1130, // ER_HOST_NOT_PRIVILEGED
        1251, // ER_NOT_SUPPORTED_AUTH_MODE
        1698, // ER_ACCESS_DENIED_NO_PASSWORD_ERROR
        2059  // Authentication plugin could not be loaded
    );

    private static volatile DatabaseMode activeMode;

    private DatabaseConnection() {}

    public static synchronized DatabaseMode initialize() throws SQLException {
        if (activeMode == null) {
            try (Connection ignored = openAndResolveMode()) {
                // Mode resolved and database ready.
            }
        }
        return activeMode;
    }

    public static Connection getConnection() throws SQLException {
        DatabaseMode mode = activeMode;
        if (mode == null) {
            synchronized (DatabaseConnection.class) {
                if (activeMode == null) {
                    return openAndResolveMode();
                }
                mode = activeMode;
            }
        }
        return mode == DatabaseMode.MYSQL ? getMySqlConnection() : openH2Connection();
    }

    public static Connection getMySqlConnection() throws SQLException {
        return DriverManager.getConnection(
            DatabaseConfig.getUrl(),
            DatabaseConfig.getUser(),
            DatabaseConfig.getPassword()
        );
    }

    public static DatabaseMode getActiveMode() {
        return activeMode;
    }

    public static boolean isH2Active() {
        return activeMode == DatabaseMode.H2;
    }

    public static boolean isH2Connection(Connection conn) {
        if (conn == null) {
            return isH2Active();
        }
        try {
            String product = conn.getMetaData().getDatabaseProductName();
            return product != null && product.toLowerCase(Locale.ROOT).contains("h2");
        } catch (SQLException e) {
            return isH2Active();
        }
    }

    public static synchronized void resetForTests() {
        activeMode = null;
    }

    private static Connection openAndResolveMode() throws SQLException {
        try {
            Connection mysqlConn = getMySqlConnection();
            activeMode = DatabaseMode.MYSQL;
            System.out.println("[CiviTrack DB] Connected to MySQL database.");
            if (DevelopmentSeeder.isDevelopmentSeedingEnabled()) {
                boolean prevAuto = mysqlConn.getAutoCommit();
                try {
                    mysqlConn.setAutoCommit(false);
                    DevelopmentSeeder.seedIfMissing(mysqlConn);
                    mysqlConn.commit();
                    System.out.println("[CiviTrack Seed] Development dataset verified/seeded on MySQL.");
                } catch (SQLException | RuntimeException seedEx) {
                    try {
                        if (!mysqlConn.getAutoCommit()) {
                            mysqlConn.rollback();
                        }
                    } catch (SQLException rollbackEx) {
                        seedEx.addSuppressed(rollbackEx);
                    }
                    throw seedEx;
                } finally {
                    try {
                        mysqlConn.setAutoCommit(prevAuto);
                    } catch (SQLException ignored) {
                    }
                }
            }
            return mysqlConn;
        } catch (SQLException mysqlEx) {
            if (!isMySqlServerUnavailable(mysqlEx)) {
                throw buildClearMySqlConfigOrAuthError(mysqlEx);
            }

            System.out.println("[CiviTrack DB] MySQL server unavailable (" + mysqlEx.getMessage()
                + "). Switching to " + H2_EVALUATION_LABEL + ".");

            Connection h2Conn = openAndInitializeH2();
            activeMode = DatabaseMode.H2;
            return h2Conn;
        }
    }

    private static Connection openAndInitializeH2() throws SQLException {
        Path dbBase = DatabaseConfig.getH2DatabaseFileBase();
        Path parentDir = dbBase.getParent();
        try {
            if (parentDir != null) {
                Files.createDirectories(parentDir);
            }
        } catch (IOException ioe) {
            throw new SQLException(
                "H2 initialization failed: cannot create local database directory '"
                    + parentDir + "': " + ioe.getMessage(),
                ioe
            );
        }

        try {
            Connection h2Conn = openH2Connection();
            try {
                H2DatabaseInitializer.initializeIfNeeded(h2Conn);
                System.out.println("[CiviTrack DB] " + H2_EVALUATION_LABEL
                    + " ready at " + dbBase);
                return h2Conn;
            } catch (SQLException | RuntimeException initEx) {
                try {
                    h2Conn.close();
                } catch (SQLException suppressed) {
                    initEx.addSuppressed(suppressed);
                }
                throw initEx;
            }
        } catch (SQLException sqle) {
            throw new SQLException(
                "H2 initialization failed at '" + dbBase + "': " + sqle.getMessage(),
                sqle.getSQLState(),
                sqle.getErrorCode(),
                sqle
            );
        }
    }

    private static Connection openH2Connection() throws SQLException {
        return DriverManager.getConnection(
            DatabaseConfig.getH2Url(),
            DatabaseConfig.getH2User(),
            DatabaseConfig.getH2Password()
        );
    }

    static boolean isMySqlServerUnavailable(SQLException ex) {
        if (ex == null) {
            return false;
        }

        List<Throwable> chain = collectThrowableChain(ex);
        for (Throwable t : chain) {
            if (isConfigurationOrAuthFailure(t)) {
                return false;
            }
        }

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

    private static boolean isConfigurationOrAuthFailure(Throwable t) {
        if (t instanceof SQLInvalidAuthorizationSpecException
            || t instanceof SQLSyntaxErrorException
            || t instanceof SSLException
            || t instanceof UnknownHostException) {
            return true;
        }
        if (t instanceof SQLException sqlEx) {
            if (NON_FALLBACK_MYSQL_ERROR_CODES.contains(sqlEx.getErrorCode())) {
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

    private static SQLException buildClearMySqlConfigOrAuthError(SQLException ex) {
        int code = ex.getErrorCode();
        String state = ex.getSQLState();
        String msgLower = safeLower(ex.getMessage());

        String prefix;
        if (code == 1045 || code == 1698 || (state != null && state.startsWith("28")) || msgLower.contains("access denied")) {
            prefix = "MySQL authentication or access error (check CIVITRACK_DB_USER / CIVITRACK_DB_PASSWORD)";
        } else if (code == 1049 || msgLower.contains("unknown database")) {
            prefix = "MySQL database not found (verify schema exists or CIVITRACK_DB_URL)";
        } else {
            prefix = "Invalid MySQL database configuration (check CIVITRACK_DB_URL)";
        }
        return new SQLException(prefix + ": " + ex.getMessage(), state, code, ex);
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

