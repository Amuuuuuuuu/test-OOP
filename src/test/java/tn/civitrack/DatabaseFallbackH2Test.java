package tn.civitrack;

import java.io.IOException;
import java.net.ServerSocket;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tn.civitrack.config.DatabaseConfig;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.DatabaseConnection;
import tn.civitrack.dao.DatabaseConnection.DatabaseMode;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.JdbcSignalementDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.dao.ZoneGeographiqueDAO;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeProbleme;
import tn.civitrack.service.AffectationService;
import tn.civitrack.service.AuthService;
import tn.civitrack.service.InterventionService;
import tn.civitrack.service.QuestionnaireService;
import tn.civitrack.service.SignalementService;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseFallbackH2Test {

    @TempDir
    Path tempDir;

    private String prevDbUrl;
    private String prevDbUser;
    private String prevDbPassword;
    private String prevH2Path;
    private Path h2DbBase;

    @BeforeEach
    void setUp() {
        prevDbUrl = System.getProperty("civitrack.db.url");
        prevDbUser = System.getProperty("civitrack.db.user");
        prevDbPassword = System.getProperty("civitrack.db.password");
        prevH2Path = System.getProperty("civitrack.h2.path");

        h2DbBase = tempDir.resolve("data").resolve("civitrack");
        System.setProperty("civitrack.h2.path", h2DbBase.toString());
        DatabaseConnection.resetForTests();
    }

    @AfterEach
    void tearDown() {
        shutdownH2IfActive();
        DatabaseConnection.resetForTests();
        restoreProperty("civitrack.db.url", prevDbUrl);
        restoreProperty("civitrack.db.user", prevDbUser);
        restoreProperty("civitrack.db.password", prevDbPassword);
        restoreProperty("civitrack.h2.path", prevH2Path);
    }

    @Test
    void fallsBackToFileBasedH2AndSeedsDataWhenMysqlIsUnavailable() throws Exception {
        configureUnavailableMysqlPort();

        DatabaseMode mode = DatabaseConnection.initialize();

        assertEquals(DatabaseMode.H2, mode);
        assertTrue(DatabaseConnection.isH2Active());
        assertTrue(DatabaseConfig.getH2Url().startsWith("jdbc:h2:file:"));
        assertFalse(DatabaseConfig.getH2Url().contains("jdbc:h2:mem:"));
        assertTrue(Files.exists(Path.of(h2DbBase + ".mv.db")), "Local H2 file database should be created");

        TransactionManager tx = new TransactionManager();
        ZoneGeographiqueDAO zoneDAO = new ZoneGeographiqueDAO();
        ServiceDAO serviceDAO = new ServiceDAO();
        JdbcSignalementDAO signalementDAO = new JdbcSignalementDAO();

        List<ZoneGeographique> zones = tx.inTransaction(zoneDAO::listerToutes);
        List<Service> services = tx.inTransaction(serviceDAO::listerTous);
        List<Signalement> signalements = tx.inTransaction(signalementDAO::listerTous);

        assertFalse(zones.isEmpty(), "Zones should be seeded on first launch");
        assertFalse(services.isEmpty(), "Services should be seeded on first launch");
        assertFalse(signalements.isEmpty(), "Initial signalements should be seeded on first launch");
    }

    @Test
    void preservesDataAcrossSimulatedApplicationRestarts() throws Exception {
        configureUnavailableMysqlPort();

        // Launch 1: initialize H2, register a citizen, and create a signalement.
        assertEquals(DatabaseMode.H2, DatabaseConnection.initialize());

        TransactionManager tx = new TransactionManager();
        JdbcUtilisateurDAO userDAO = new JdbcUtilisateurDAO();
        JdbcSignalementDAO signalementDAO = new JdbcSignalementDAO();
        ZoneGeographiqueDAO zoneDAO = new ZoneGeographiqueDAO();
        AuthService authService = new AuthService(userDAO, tx);
        SignalementService signalementService = new SignalementService(signalementDAO, new QuestionnaireService(), tx);

        int initialZonesCount = tx.inTransaction(zoneDAO::listerToutes).size();
        var reg = authService.registerCitoyen(
            "Trabelsi",
            "Youssef",
            "youssef.trabelsi@civitrack.tn",
            "+216 55 999 111",
            "12 Rue de Marseille, Tunis",
            "secret123"
        );
        long zoneId = tx.inTransaction(zoneDAO::listerToutes).get(0).getId();

        Signalement created = signalementService.creerSignalement(
            UUID.randomUUID(),
            "Chaussée dégradée Rue de Marseille",
            "Nid de poule profond bloquant partiellement la voie de droite.",
            TypeProbleme.NID_DE_POULE,
            36.8015,
            10.1810,
            "12 Rue de Marseille",
            zoneId,
            false,
            null,
            validQuestionnaireResponses(),
            reg.utilisateur()
        );
        String createdRef = created.getReference();

        // Simulate app shutdown and fresh relaunch against the same local H2 file.
        shutdownH2IfActive();
        DatabaseConnection.resetForTests();

        assertEquals(DatabaseMode.H2, DatabaseConnection.initialize());

        var loginRes = authService.login("youssef.trabelsi@civitrack.tn", "secret123");
        assertEquals("CITOYEN", loginRes.utilisateur().getRole());

        int secondLaunchZonesCount = tx.inTransaction(zoneDAO::listerToutes).size();
        assertEquals(initialZonesCount, secondLaunchZonesCount, "Seed data must not be duplicated on restart");

        Signalement reloaded = tx.inTransaction(conn -> signalementDAO.trouverParReference(createdRef, conn))
            .orElseThrow(() -> new AssertionError("Signalement persisted before restart should still exist"));
        assertEquals("Chaussée dégradée Rue de Marseille", reloaded.getTitre());
    }

    @Test
    void supportsAuthRbacAndFullCrudWorkflowOnH2() throws Exception {
        configureUnavailableMysqlPort();
        assertEquals(DatabaseMode.H2, DatabaseConnection.initialize());

        TransactionManager tx = new TransactionManager();
        JdbcUtilisateurDAO userDAO = new JdbcUtilisateurDAO();
        JdbcSignalementDAO signalementDAO = new JdbcSignalementDAO();
        ServiceDAO serviceDAO = new ServiceDAO();
        ZoneGeographiqueDAO zoneDAO = new ZoneGeographiqueDAO();
        AffectationDAO affectationDAO = new AffectationDAO();
        InterventionDAO interventionDAO = new InterventionDAO();

        AuthService authService = new AuthService(userDAO, tx);
        SignalementService signalementService = new SignalementService(signalementDAO, new QuestionnaireService(), tx);
        AffectationService affectationService = new AffectationService(signalementDAO, serviceDAO, affectationDAO, tx);
        InterventionService interventionService = new InterventionService(signalementDAO, affectationDAO, interventionDAO, tx);

        // Seeded admin and citizen authentication
        var adminAuth = authService.login("admin@civitrack.tn", "admin123");
        assertEquals("ADMINISTRATEUR", adminAuth.utilisateur().getRole());

        var citizenAuth = authService.login("citoyen@civitrack.tn", "citoyen123");
        assertEquals("CITOYEN", citizenAuth.utilisateur().getRole());

        // Find Voirie service (supports NID_DE_POULE) and a covered zone
        Service voirie = tx.inTransaction(serviceDAO::listerTous).stream()
            .filter(s -> s.getCompetences().contains(TypeProbleme.NID_DE_POULE) && !s.getZoneIds().isEmpty())
            .findFirst()
            .orElseThrow();
        long coveredZoneId = voirie.getZoneIds().iterator().next();

        // Admin creates a new agent (exercises H2 direct path replacing MySQL stored procedure)
        Agent createdAgent = authService.createAgentByAdmin(
            adminAuth.utilisateur(),
            "Haddad",
            "Sami",
            "sami.haddad@civitrack.tn",
            "+216 71 200 300",
            "AGT-H2-901",
            "Chef d'équipe H2",
            voirie.getId(),
            "agentpass123"
        );
        assertTrue(createdAgent.getId() > 0);
        var agentAuth = authService.login("sami.haddad@civitrack.tn", "agentpass123");
        assertEquals("AGENT", agentAuth.utilisateur().getRole());

        // Citizen submits a report, admin validates and assigns, agent executes intervention, admin resolves
        Signalement s = signalementService.creerSignalement(
            UUID.randomUUID(),
            "Nid de poule avenue Habib Bourguiba",
            "Dégradation importante nécessitant intervention rapide.",
            TypeProbleme.NID_DE_POULE,
            36.8001,
            10.1865,
            "Avenue Habib Bourguiba",
            coveredZoneId,
            false,
            null,
            validQuestionnaireResponses(),
            citizenAuth.utilisateur()
        );
        assertEquals(StatutSignalement.EN_ATTENTE_VALIDATION, s.getStatut());

        Signalement validated = signalementService.validerParAdmin(
            s.getId(),
            Priorite.ELEVEE,
            "Validé pour traitement",
            adminAuth.utilisateur()
        );
        assertEquals(StatutSignalement.VALIDE, validated.getStatut());

        Affectation aff = affectationService.affecterAuService(
            s.getId(),
            voirie.getId(),
            "Affectation service Voirie",
            adminAuth.utilisateur()
        );
        assertTrue(aff.getId() > 0);

        Intervention intervention = interventionService.programmerIntervention(
            s.getId(),
            LocalDateTime.now().plusHours(4),
            90,
            "Équipe Voirie H2",
            "Préparation enrobé à chaud",
            (Agent) agentAuth.utilisateur()
        );
        interventionService.demarrerIntervention(s.getId(), intervention.getId(), (Agent) agentAuth.utilisateur());
        interventionService.terminerIntervention(
            s.getId(),
            intervention.getId(),
            "Rebouchage complet effectué et compacté.",
            "RAS",
            (Agent) agentAuth.utilisateur()
        );

        Signalement resolved = signalementService.deciderResolutionParAdmin(
            s.getId(),
            "Clôture validée",
            adminAuth.utilisateur(),
            interventionDAO
        );
        assertEquals(StatutSignalement.RESOLU, resolved.getStatut());

        // Lock helper compatibility on H2
        tx.inTransaction(conn -> {
            assertTrue(signalementDAO.acquerirVerrouTentative("test_lock_h2", conn));
            signalementDAO.libererVerrouTentative("test_lock_h2", conn);
            return null;
        });

        assertFalse(tx.inTransaction(zoneDAO::listerToutes).isEmpty());
    }

    @Test
    void doesNotSilentlyFallbackOnInvalidMysqlConfiguration() {
        System.setProperty("civitrack.db.url", "jdbc:invalid://127.0.0.1:3306/civitrack");
        System.setProperty("civitrack.db.user", "civitrack_app");
        System.setProperty("civitrack.db.password", "");

        SQLException ex = assertThrows(SQLException.class, DatabaseConnection::initialize);
        assertTrue(
            ex.getMessage().contains("Invalid MySQL database configuration"),
            "Expected clear configuration error, got: " + ex.getMessage()
        );
        assertNull(DatabaseConnection.getActiveMode(), "Active mode must remain unset on config error");
        assertFalse(Files.exists(Path.of(h2DbBase + ".mv.db")), "H2 database must not be created on config error");
    }

    private void configureUnavailableMysqlPort() throws IOException {
        int unusedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            unusedPort = socket.getLocalPort();
        }
        System.setProperty(
            "civitrack.db.url",
            "jdbc:mysql://127.0.0.1:" + unusedPort + "/civitrack?useSSL=false&allowPublicKeyRetrieval=true&connectTimeout=1000"
        );
        System.setProperty("civitrack.db.user", "civitrack_app");
        System.setProperty("civitrack.db.password", "");
    }

    private static List<ReponseQuestionnaire> validQuestionnaireResponses() {
        return List.of(
            new ReponseQuestionnaire("Q_CIRCULATION", "RALENTISSEMENT"),
            new ReponseQuestionnaire("Q_DANGER_IMMEDIAT", "MODERE"),
            new ReponseQuestionnaire("Q_PROXIMITE_ETABLISSEMENT", "AXE_PASSANT"),
            new ReponseQuestionnaire("Q_ETENDUE", "MOYENNE")
        );
    }

    private static void shutdownH2IfActive() {
        if (DatabaseConnection.isH2Active()) {
            try (Connection c = DatabaseConnection.getConnection();
                 Statement st = c.createStatement()) {
                st.execute("SHUTDOWN");
            } catch (SQLException ignored) {
            }
        }
    }

    private static void restoreProperty(String key, String previous) {
        if (previous == null) {
            System.clearProperty(key);
        } else {
            System.setProperty(key, previous);
        }
    }
}
