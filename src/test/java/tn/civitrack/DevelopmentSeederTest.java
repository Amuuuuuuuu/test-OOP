package tn.civitrack;

import java.io.IOException;
import java.net.ServerSocket;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tn.civitrack.dao.DatabaseConnection;
import tn.civitrack.dao.DevelopmentSeeder;
import tn.civitrack.dao.JdbcSignalementDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Signalement;
import tn.civitrack.service.AuthService;
import tn.civitrack.service.QuestionnaireService;
import tn.civitrack.service.SignalementService;

import static org.junit.jupiter.api.Assertions.*;

class DevelopmentSeederTest {
    @TempDir
    Path tempDir;

    private String prevDbUrl;
    private String prevH2Path;

    @BeforeEach
    void setUp() throws IOException {
        prevDbUrl = System.getProperty("civitrack.db.url");
        prevH2Path = System.getProperty("civitrack.h2.path");
        int unusedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            unusedPort = socket.getLocalPort();
        }
        System.setProperty("civitrack.db.url",
            "jdbc:mysql://127.0.0.1:" + unusedPort + "/civitrack?useSSL=false&connectTimeout=500");
        System.setProperty("civitrack.h2.path", tempDir.resolve("seed-test").toString());
        DatabaseConnection.resetForTests();
    }

    @AfterEach
    void tearDown() {
        if (DatabaseConnection.isH2Active()) {
            try (Connection c = DatabaseConnection.getConnection(); Statement st = c.createStatement()) {
                st.execute("SHUTDOWN");
            } catch (SQLException ignored) {
            }
        }
        DatabaseConnection.resetForTests();
        if (prevDbUrl == null) System.clearProperty("civitrack.db.url");
        else System.setProperty("civitrack.db.url", prevDbUrl);
        if (prevH2Path == null) System.clearProperty("civitrack.h2.path");
        else System.setProperty("civitrack.h2.path", prevH2Path);
    }

    @Test
    void seedingIsIdempotentAndAccountsAuthenticate() throws Exception {
        DatabaseConnection.initialize();
        TransactionManager tx = new TransactionManager();
        long countBefore = tx.inTransaction(conn -> count(conn, "signalement"));
        long usersBefore = tx.inTransaction(conn -> count(conn, "utilisateur"));

        // Running DevelopmentSeeder again must not duplicate or fail
        tx.inTransaction(conn -> {
            DevelopmentSeeder.seedIfMissing(conn);
            return null;
        });

        long countAfter = tx.inTransaction(conn -> count(conn, "signalement"));
        long usersAfter = tx.inTransaction(conn -> count(conn, "utilisateur"));
        assertEquals(countBefore, countAfter);
        assertEquals(usersBefore, usersAfter);
        assertTrue(countAfter >= 11);

        AuthService auth = new AuthService(new JdbcUtilisateurDAO(), tx);
        assertEquals("ADMINISTRATEUR", auth.login("admin@civitrack.tn", "admin123").utilisateur().getRole());
        assertEquals("CITOYEN", auth.login("citoyen@civitrack.tn", "citoyen123").utilisateur().getRole());
        assertEquals("AGENT", auth.login("agent.voirie@civitrack.tn", "agent123").utilisateur().getRole());
        assertEquals("AGENT", auth.login("agent.police@civitrack.tn", "agent123").utilisateur().getRole());
        assertEquals("AGENT", auth.login("agent.trottoirs@civitrack.tn", "agent123").utilisateur().getRole());

        SignalementService sigService = new SignalementService(new JdbcSignalementDAO(), new QuestionnaireService(), tx);
        Signalement anon = sigService.suivreAnonyme("CT-2026-0003", "ANON5TEST2CODE3VALID");
        assertTrue(anon.isCreeAnonymement());
    }

    private long count(Connection conn, String table) throws SQLException {
        try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery("SELECT COUNT(*) FROM " + table)) {
            return rs.next() ? rs.getLong(1) : 0;
        }
    }
}
