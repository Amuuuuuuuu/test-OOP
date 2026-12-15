package tn.civitrack;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStreamWriter;
import java.io.PrintWriter;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tn.civitrack.config.BrevoSmtpConfig;
import tn.civitrack.config.EnvLoader;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.ContestationDAO;
import tn.civitrack.dao.DatabaseConnection;
import tn.civitrack.dao.DatabaseConnection.DatabaseMode;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.JdbcSignalementDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Notification;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.CanalNotification;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutEnvoi;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeNotification;
import tn.civitrack.model.enums.TypeProbleme;
import tn.civitrack.service.AffectationService;
import tn.civitrack.service.AuthService;
import tn.civitrack.service.BrevoSmtpMailSender;
import tn.civitrack.service.EmailDeliveryResult;
import tn.civitrack.service.EmailMessage;
import tn.civitrack.service.InterventionService;
import tn.civitrack.service.MailSender;
import tn.civitrack.service.NotificationService;
import tn.civitrack.service.QuestionnaireService;
import tn.civitrack.service.SignalementService;

import static org.junit.jupiter.api.Assertions.*;

class BrevoSmtpAndNotificationTest {

    @TempDir
    Path tempDir;

    private String prevDbUrl;
    private String prevDbUser;
    private String prevDbPassword;
    private String prevH2Path;

    @BeforeEach
    void setUp() {
        prevDbUrl = System.getProperty("civitrack.db.url");
        prevDbUser = System.getProperty("civitrack.db.user");
        prevDbPassword = System.getProperty("civitrack.db.password");
        prevH2Path = System.getProperty("civitrack.h2.path");
    }

    @AfterEach
    void tearDown() {
        shutdownH2IfActive();
        DatabaseConnection.resetForTests();
        restoreProperty("civitrack.db.url", prevDbUrl);
        restoreProperty("civitrack.db.user", prevDbUser);
        restoreProperty("civitrack.db.password", prevDbPassword);
        restoreProperty("civitrack.h2.path", prevH2Path);
        System.clearProperty("civitrack.brevo.host");
        System.clearProperty("civitrack.brevo.port");
        System.clearProperty("civitrack.brevo.login");
        System.clearProperty("civitrack.brevo.key");
        System.clearProperty("civitrack.brevo.senderEmail");
        System.clearProperty("civitrack.brevo.senderName");
    }

    @Test
    void validatesBrevoSmtpConfigDefaultsAndRedactsCredentials() {
        System.setProperty("civitrack.brevo.host", "smtp-relay.brevo.com");
        System.setProperty("civitrack.brevo.login", "smtp-user@example.tn");
        System.setProperty("civitrack.brevo.key", "xkeysib-super-secret-value");
        System.setProperty("civitrack.brevo.senderEmail", "no-reply@civitrack.tn");
        System.setProperty("civitrack.brevo.senderName", "CiviTrack");

        BrevoSmtpConfig cfg = BrevoSmtpConfig.fromEnv();
        assertTrue(cfg.isConfigured(), () -> "Expected valid config, got " + cfg.validate());
        assertEquals(587, cfg.getPort());
        assertTrue(cfg.isStartTlsEnabled());
        assertTrue(cfg.isStartTlsRequired());
        assertFalse(cfg.toString().contains("xkeysib-super-secret-value"));
        assertFalse(cfg.toString().contains("smtp-user@example.tn"));

        BrevoSmtpConfig invalid = new BrevoSmtpConfig(
            " ",
            70000,
            null,
            null,
            "not-an-email",
            null,
            true,
            true,
            1000,
            1000
        );
        assertFalse(invalid.isConfigured());
        assertTrue(invalid.validate().size() >= 4);
        assertFalse(BrevoSmtpConfig.isValidEmailAddress("bad@@domain"));
        assertTrue(BrevoSmtpConfig.isValidEmailAddress("citoyen@civitrack.tn"));
    }

    @Test
    void parsesDotEnvSafelyWithoutExposingComments() throws IOException {
        Path envFile = tempDir.resolve(".env");
        Files.writeString(envFile, """
            # Comment line
            BREVO_SMTP_HOST=smtp-relay.brevo.com
            export BREVO_SMTP_PORT=587
            BREVO_SENDER_NAME="CiviTrack Municipalité"
            GEOAPIFY_API_KEY='demo-key-value'
            """, StandardCharsets.UTF_8);

        Map<String, String> parsed = EnvLoader.loadDotEnv(envFile);
        assertEquals("smtp-relay.brevo.com", parsed.get("BREVO_SMTP_HOST"));
        assertEquals("587", parsed.get("BREVO_SMTP_PORT"));
        assertEquals("CiviTrack Municipalité", parsed.get("BREVO_SENDER_NAME"));
        assertEquals("demo-key-value", parsed.get("GEOAPIFY_API_KEY"));
    }

    @Test
    void deliversEmailOverLocalMockSmtpServerAndHandlesAuthOrStartTlsFailures() throws Exception {
        try (MockSmtpServer smtpOk = new MockSmtpServer(false)) {
            smtpOk.start();
            BrevoSmtpConfig cfg = new BrevoSmtpConfig(
                "127.0.0.1",
                smtpOk.getPort(),
                "login@civitrack.tn",
                "secret-smtp-key-123",
                "no-reply@civitrack.tn",
                "CiviTrack",
                false,
                false,
                2000,
                2000
            );
            BrevoSmtpMailSender sender = new BrevoSmtpMailSender(cfg);
            EmailDeliveryResult res = sender.send(new EmailMessage(
                "amina@civitrack.tn",
                "Amina Ben Ali",
                "Confirmation de signalement",
                "Votre signalement a été enregistré.",
                "<p>Votre signalement a été enregistré.</p>"
            ));
            assertTrue(res.isSent(), "Expected successful SMTP send: " + res.errorSummary());
            assertTrue(smtpOk.awaitMessages(1, 3));
            String captured = smtpOk.capturedMessages.get(0);
            assertTrue(captured.contains("MAIL FROM:<no-reply@civitrack.tn>"));
            assertTrue(captured.contains("RCPT TO:<amina@civitrack.tn>"));
            assertTrue(captured.contains("Subject:"));
        }

        // Auth failure (535) must fail gracefully and never leak SMTP key
        try (MockSmtpServer smtpAuthFail = new MockSmtpServer(true)) {
            smtpAuthFail.start();
            BrevoSmtpConfig cfg = new BrevoSmtpConfig(
                "127.0.0.1",
                smtpAuthFail.getPort(),
                "login@civitrack.tn",
                "secret-smtp-key-123",
                "no-reply@civitrack.tn",
                "CiviTrack",
                false,
                false,
                2000,
                2000
            );
            BrevoSmtpMailSender sender = new BrevoSmtpMailSender(cfg);
            EmailDeliveryResult res = sender.send(new EmailMessage(
                "amina@civitrack.tn",
                "Amina",
                "Test Auth Fail",
                "Corps test",
                null
            ));
            assertEquals(EmailDeliveryResult.Status.FAILED, res.status());
            assertEquals("SMTP_AUTH_FAILED", res.errorCode());
            assertFalse(res.errorSummary().contains("secret-smtp-key-123"));
        }

        // Required STARTTLS against server without STARTTLS fails safely
        try (MockSmtpServer smtpNoTls = new MockSmtpServer(false)) {
            smtpNoTls.start();
            BrevoSmtpConfig cfg = new BrevoSmtpConfig(
                "127.0.0.1",
                smtpNoTls.getPort(),
                "login@civitrack.tn",
                "secret-smtp-key-123",
                "no-reply@civitrack.tn",
                "CiviTrack",
                true,
                true,
                2000,
                2000
            );
            BrevoSmtpMailSender sender = new BrevoSmtpMailSender(cfg);
            EmailDeliveryResult res = sender.send(new EmailMessage(
                "amina@civitrack.tn",
                "Amina",
                "Test STARTTLS Required",
                "Corps test",
                null
            ));
            assertEquals(EmailDeliveryResult.Status.FAILED, res.status());
            assertFalse(res.errorSummary().contains("secret-smtp-key-123"));
        }
    }

    @Test
    void respectsEmailPreferencesPreventsDuplicatesAndPreservesCommittedTransactionsOnSmtpFailure() throws Exception {
        initH2();
        TransactionManager tx = new TransactionManager();
        JdbcUtilisateurDAO userDAO = new JdbcUtilisateurDAO();
        JdbcSignalementDAO sigDAO = new JdbcSignalementDAO();
        ServiceDAO serviceDAO = new ServiceDAO();
        AffectationDAO affDAO = new AffectationDAO();
        InterventionDAO intDAO = new InterventionDAO();
        NotificationDAO notifDAO = new NotificationDAO();
        ContestationDAO contestationDAO = new ContestationDAO();

        // Point BrevoSmtpMailSender to an unreachable localhost port to simulate SMTP outage
        int closedPort;
        try (ServerSocket ss = new ServerSocket(0)) {
            closedPort = ss.getLocalPort();
        }
        BrevoSmtpConfig failingSmtp = new BrevoSmtpConfig(
            "127.0.0.1",
            closedPort,
            "login@civitrack.tn",
            "secret-key",
            "no-reply@civitrack.tn",
            "CiviTrack",
            false,
            false,
            500,
            500
        );
        NotificationService failingNotifService = new NotificationService(
            notifDAO,
            userDAO,
            tx,
            new BrevoSmtpMailSender(failingSmtp)
        );
        SignalementService sigServiceWithFailingMail = new SignalementService(
            sigDAO,
            new QuestionnaireService(),
            tx,
            notifDAO,
            userDAO,
            failingNotifService
        );
        AuthService authService = new AuthService(userDAO, tx, failingNotifService);

        var adminAuth = authService.login("admin@civitrack.tn", "admin123");
        var regOptIn = authService.registerCitoyen(
            "Mansouri",
            "Lina",
            "lina.mansouri@civitrack.tn",
            "+216 20 111 222",
            "Tunis",
            "secret123",
            true
        );
        Citoyen citoyenOptIn = (Citoyen) regOptIn.utilisateur();
        assertTrue(citoyenOptIn.isNotificationsEmail());

        Service voirie = tx.inTransaction(serviceDAO::listerTous).stream()
            .filter(s -> s.getCompetences().contains(TypeProbleme.NID_DE_POULE) && !s.getZoneIds().isEmpty())
            .findFirst()
            .orElseThrow();
        long zoneId = voirie.getZoneIds().iterator().next();

        // SMTP outage must NOT roll back report creation or in-app notifications
        UUID opId = UUID.randomUUID();
        Signalement created = sigServiceWithFailingMail.creerSignalement(
            opId,
            "Effondrement bordure trottoir",
            "Dégradation signalée malgré indisponibilité SMTP.",
            TypeProbleme.NID_DE_POULE,
            36.8012,
            10.1811,
            "Rue de Rome, Tunis",
            zoneId,
            false,
            null,
            validResponses(),
            citoyenOptIn
        );
        assertTrue(created.getId() > 0);
        assertTrue(tx.inTransaction(conn -> sigDAO.trouverParId(created.getId(), conn)).isPresent());

        // Validate report -> in-app notification is created, email failure is audited separately and doesn't pollute app list
        Signalement validated = sigServiceWithFailingMail.validerParAdmin(
            created.getId(),
            Priorite.ELEVEE,
            "Validé avec SMTP HS",
            adminAuth.utilisateur()
        );
        assertEquals(StatutSignalement.VALIDE, validated.getStatut());
        List<Notification> appNotifications = tx.inTransaction(conn -> notifDAO.listerPourUtilisateur(citoyenOptIn.getId(), conn));
        assertEquals(1, appNotifications.size());
        assertEquals(CanalNotification.APPLICATION, appNotifications.get(0).getCanal());
        List<Notification> emailAudit = tx.inTransaction(conn -> notifDAO.listerParCanal(citoyenOptIn.getId(), CanalNotification.EMAIL, conn));
        assertFalse(emailAudit.isEmpty());
        assertTrue(emailAudit.stream().allMatch(n -> n.getStatutEnvoi() == StatutEnvoi.ECHEC));

        // Now test successful mail recording across all workflow events, preference opt-out, and duplicate prevention
        List<EmailMessage> sentEmails = new CopyOnWriteArrayList<>();
        MailSender recordingSender = msg -> {
            sentEmails.add(msg);
            return EmailDeliveryResult.sent();
        };
        NotificationService notifService = new NotificationService(notifDAO, userDAO, tx, recordingSender);
        AuthService authOk = new AuthService(userDAO, tx, notifService);
        SignalementService sigService = new SignalementService(sigDAO, new QuestionnaireService(), tx, notifDAO, userDAO, notifService);
        AffectationService affService = new AffectationService(sigDAO, serviceDAO, affDAO, tx, notifDAO, userDAO, notifService);
        InterventionService intService = new InterventionService(sigDAO, affDAO, intDAO, tx, notifDAO, userDAO, notifService);

        // 1) Citizen with email disabled receives NO email on report creation or status change, yet keeps in-app notifications
        var regOptOut = authOk.registerCitoyen(
            "Ben Salem",
            "Karim",
            "karim.bensalem@civitrack.tn",
            null,
            "Tunis",
            "secret123",
            false
        );
        assertEquals(0, sentEmails.size());
        Signalement optOutReport = sigService.creerSignalement(
            UUID.randomUUID(),
            "Lampadaire cassé",
            "Pas d'éclairage public sur la rue.",
            TypeProbleme.NID_DE_POULE,
            36.8030,
            10.1840,
            "Rue Charles de Gaulle",
            zoneId,
            false,
            null,
            validResponses(),
            regOptOut.utilisateur()
        );
        sigService.rejeterParAdmin(optOutReport.getId(), "Doublon hors périmètre", adminAuth.utilisateur());
        assertEquals(0, sentEmails.size(), "User with notificationsEmail=false must receive zero emails");
        assertEquals(1, tx.inTransaction(conn -> notifDAO.listerPourUtilisateur(regOptOut.utilisateur().getId(), conn)).size());

        // 2) Full workflow with notificationsEmail=true + idempotence retry check
        UUID retryOpId = UUID.randomUUID();
        Signalement s1 = sigService.creerSignalement(
            retryOpId,
            "Affaissement chaussée",
            "Trou dangereux en pleine voie.",
            TypeProbleme.NID_DE_POULE,
            36.8050,
            10.1850,
            "Avenue de France",
            zoneId,
            false,
            null,
            validResponses(),
            citoyenOptIn
        );
        // Retried identical idOperation MUST NOT send a second creation email
        Signalement s1Retry = sigService.creerSignalement(
            retryOpId,
            "Affaissement chaussée",
            "Trou dangereux en pleine voie.",
            TypeProbleme.NID_DE_POULE,
            36.8050,
            10.1850,
            "Avenue de France",
            zoneId,
            false,
            null,
            validResponses(),
            citoyenOptIn
        );
        assertEquals(s1.getId(), s1Retry.getId());
        assertEquals(1, sentEmails.size(), "Retried creation must send only 1 confirmation email");

        sigService.validerParAdmin(s1.getId(), Priorite.CRITIQUE, "Prioritaire", adminAuth.utilisateur());
        affService.affecterAuService(s1.getId(), voirie.getId(), "Urgence voirie", adminAuth.utilisateur());

        Agent agent = tx.inTransaction(userDAO::listerAgents).stream()
            .filter(a -> Long.valueOf(voirie.getId()).equals(a.getIdService()))
            .findFirst()
            .orElseThrow();
        Intervention interv = intService.programmerIntervention(
            s1.getId(),
            LocalDateTime.now().plusHours(2),
            60,
            "Équipe Alpha",
            "Intervention planifiée",
            agent
        );
        intService.demarrerIntervention(s1.getId(), interv.getId(), agent);
        intService.terminerIntervention(s1.getId(), interv.getId(), "Enrobé posé", "OK", agent);
        sigService.deciderResolutionParAdmin(s1.getId(), "Résolu et vérifié", adminAuth.utilisateur(), intDAO);

        Contestation contestation = new Contestation();
        contestation.setIdSignalement(s1.getId());
        contestation.setIdCitoyen(citoyenOptIn.getId());
        contestation.setMotif("Reprise partielle insuffisante");
        tx.inTransaction(conn -> contestationDAO.creer(contestation, conn));
        contestation.accepter("Réouverture accordée après vérification", adminAuth.utilisateur().getId());
        tx.inTransaction(conn -> {
            contestationDAO.enregistrerDecision(contestation, conn);
            return null;
        });
        notifService.notifyContestationDecision(contestation, s1, true);

        // Expect: created (1) + validated (1) + assigned (1) + programmed (1) + started (1) + finished (1) + resolved (1) + contestation (1) = 8
        assertEquals(8, sentEmails.size());
        assertTrue(sentEmails.stream().allMatch(m -> "lina.mansouri@civitrack.tn".equals(m.toEmail())));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Confirmation de signalement")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Signalement validé")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Signalement affecté")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Intervention programmée")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Intervention en cours")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Intervention terminée")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Signalement résolu")));
        assertTrue(sentEmails.stream().anyMatch(m -> m.subject().contains("Contestation acceptée")));

        // Duplicate dispatch with same key is skipped
        EmailDeliveryResult dup = notifService.dispatchNotificationEmail(
            citoyenOptIn,
            s1.getId(),
            null,
            TypeNotification.CHANGEMENT_STATUT,
            "Sujet test",
            "Résumé test",
            null,
            "DEDUPE_TEST_KEY"
        );
        EmailDeliveryResult dup2 = notifService.dispatchNotificationEmail(
            citoyenOptIn,
            s1.getId(),
            null,
            TypeNotification.CHANGEMENT_STATUT,
            "Sujet test",
            "Résumé test",
            null,
            "DEDUPE_TEST_KEY"
        );
        assertTrue(dup.isSent());
        assertEquals("DUPLICATE", dup2.errorCode());
        assertEquals(9, sentEmails.size());
    }

    private void initH2() throws Exception {
        Path h2DbBase = tempDir.resolve("data").resolve("civitrack");
        System.setProperty("civitrack.h2.path", h2DbBase.toString());
        DatabaseConnection.resetForTests();
        int unusedPort;
        try (ServerSocket socket = new ServerSocket(0)) {
            unusedPort = socket.getLocalPort();
        }
        System.setProperty(
            "civitrack.db.url",
            "jdbc:mysql://127.0.0.1:" + unusedPort + "/civitrack?useSSL=false&allowPublicKeyRetrieval=true&connectTimeout=500"
        );
        System.setProperty("civitrack.db.user", "civitrack_app");
        System.setProperty("civitrack.db.password", "");
        assertEquals(DatabaseMode.H2, DatabaseConnection.initialize());
    }

    private static List<ReponseQuestionnaire> validResponses() {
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

    private static final class MockSmtpServer implements AutoCloseable {
        private final ServerSocket serverSocket;
        private final boolean rejectAuth;
        private final List<String> capturedMessages = new ArrayList<>();
        private final CountDownLatch messageLatch = new CountDownLatch(1);
        private final AtomicInteger connectionCount = new AtomicInteger();
        private volatile boolean running = true;
        private Thread thread;

        MockSmtpServer(boolean rejectAuth) throws IOException {
            this.serverSocket = new ServerSocket(0, 10, InetAddress.getByName("127.0.0.1"));
            this.rejectAuth = rejectAuth;
        }

        int getPort() {
            return serverSocket.getLocalPort();
        }

        void start() {
            thread = new Thread(() -> {
                while (running && !serverSocket.isClosed()) {
                    try {
                        Socket client = serverSocket.accept();
                        connectionCount.incrementAndGet();
                        handleClient(client);
                    } catch (IOException ignored) {
                        if (!running) break;
                    }
                }
            }, "mock-smtp-server");
            thread.setDaemon(true);
            thread.start();
        }

        boolean awaitMessages(int count, int timeoutSeconds) throws InterruptedException {
            messageLatch.await(timeoutSeconds, TimeUnit.SECONDS);
            return capturedMessages.size() >= count;
        }

        private void handleClient(Socket socket) {
            try (socket;
                 BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
                 PrintWriter out = new PrintWriter(new OutputStreamWriter(socket.getOutputStream(), StandardCharsets.UTF_8), true)) {
                out.print("220 127.0.0.1 ESMTP MockBrevo\r\n");
                out.flush();

                StringBuilder transcript = new StringBuilder();
                boolean inData = false;
                String line;
                while ((line = in.readLine()) != null) {
                    if (inData) {
                        if (".".equals(line)) {
                            inData = false;
                            synchronized (capturedMessages) {
                                capturedMessages.add(transcript.toString());
                            }
                            messageLatch.countDown();
                            out.print("250 2.0.0 Ok queued\r\n");
                            out.flush();
                        } else {
                            transcript.append(line).append('\n');
                        }
                        continue;
                    }

                    transcript.append(line).append('\n');
                    String upper = line.toUpperCase();
                    if (upper.startsWith("EHLO") || upper.startsWith("HELO")) {
                        out.print("250-127.0.0.1\r\n");
                        out.print("250 AUTH PLAIN LOGIN\r\n");
                        out.flush();
                    } else if (upper.startsWith("AUTH PLAIN")) {
                        if (line.trim().equalsIgnoreCase("AUTH PLAIN")) {
                            out.print("334 \r\n");
                            out.flush();
                            in.readLine();
                        }
                        if (rejectAuth) {
                            out.print("535 5.7.8 Authentication credentials invalid\r\n");
                        } else {
                            out.print("235 2.7.0 Authentication successful\r\n");
                        }
                        out.flush();
                    } else if (upper.startsWith("AUTH LOGIN")) {
                        out.print("334 VXNlcm5hbWU6\r\n");
                        out.flush();
                        in.readLine();
                        out.print("334 UGFzc3dvcmQ6\r\n");
                        out.flush();
                        in.readLine();
                        if (rejectAuth) {
                            out.print("535 5.7.8 Authentication credentials invalid\r\n");
                        } else {
                            out.print("235 2.7.0 Authentication successful\r\n");
                        }
                        out.flush();
                    } else if (upper.startsWith("MAIL FROM:") || upper.startsWith("RCPT TO:")) {
                        out.print("250 2.1.0 Ok\r\n");
                        out.flush();
                    } else if (upper.equals("DATA")) {
                        inData = true;
                        out.print("354 Start mail input; end with <CRLF>.<CRLF>\r\n");
                        out.flush();
                    } else if (upper.equals("QUIT")) {
                        out.print("221 2.0.0 Bye\r\n");
                        out.flush();
                        break;
                    } else {
                        out.print("250 Ok\r\n");
                        out.flush();
                    }
                }
            } catch (IOException ignored) {
            }
        }

        @Override
        public void close() throws IOException {
            running = false;
            serverSocket.close();
        }
    }
}
