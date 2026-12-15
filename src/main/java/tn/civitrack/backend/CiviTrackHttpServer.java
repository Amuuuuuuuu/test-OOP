package tn.civitrack.backend;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicReference;
import tn.civitrack.config.AppConfig;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.ContestationDAO;
import tn.civitrack.dao.DatabaseConnection;
import tn.civitrack.dao.DatabaseConnection.DatabaseMode;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.JdbcSignalementDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.PieceJointeDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.dao.ZoneGeographiqueDAO;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.PieceJointe;
import tn.civitrack.model.ReponseQuestionnaire;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.Utilisateur;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.CategoriePieceJointe;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutIntervention;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeFichier;
import tn.civitrack.model.enums.TypeNotification;
import tn.civitrack.model.enums.TypeProbleme;
import tn.civitrack.model.enums.TypeZone;
import tn.civitrack.service.AffectationService;
import tn.civitrack.service.AuthService;
import tn.civitrack.service.GeoapifyService;
import tn.civitrack.service.InterventionService;
import tn.civitrack.service.NotificationService;
import tn.civitrack.service.PieceJointeStorage;
import tn.civitrack.service.QuestionnaireService;
import tn.civitrack.service.SecurityUtil;
import tn.civitrack.service.SignalementService;
import tn.civitrack.service.StatistiquesService;

public class CiviTrackHttpServer {
    private final HttpServer server;
    private final ObjectMapper mapper;
    private final AuthService authService;
    private final SignalementService signalementService;
    private final QuestionnaireService questionnaireService;
    private final AffectationService affectationService;
    private final InterventionService interventionService;
    private final StatistiquesService statistiquesService;
    private final NotificationService notificationService;
    private final GeoapifyService geoapifyService;
    private final JdbcSignalementDAO signalementDAO = new JdbcSignalementDAO();
    private final JdbcUtilisateurDAO utilisateurDAO = new JdbcUtilisateurDAO();
    private final ServiceDAO serviceDAO = new ServiceDAO();
    private final ZoneGeographiqueDAO zoneDAO = new ZoneGeographiqueDAO();
    private final NotificationDAO notificationDAO = new NotificationDAO();
    private final PieceJointeDAO pieceJointeDAO = new PieceJointeDAO();
    private final InterventionDAO interventionDAO = new InterventionDAO();
    private final ContestationDAO contestationDAO = new ContestationDAO();
    private final AffectationDAO affectationDAO = new AffectationDAO();
    private final TransactionManager tx = new TransactionManager();

    public CiviTrackHttpServer(int port) throws IOException {
        this(port, null, null);
    }

    public CiviTrackHttpServer(int port, NotificationService customNotificationService, GeoapifyService customGeoapifyService) throws IOException {
        this.mapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        this.notificationService = customNotificationService != null
            ? customNotificationService
            : new NotificationService(notificationDAO, utilisateurDAO, tx);
        this.geoapifyService = customGeoapifyService != null
            ? customGeoapifyService
            : new GeoapifyService();
        this.authService = new AuthService(utilisateurDAO, tx, this.notificationService);
        this.questionnaireService = new QuestionnaireService();
        this.signalementService = new SignalementService(signalementDAO, questionnaireService, tx, notificationDAO, utilisateurDAO, this.notificationService);
        this.affectationService = new AffectationService(signalementDAO, serviceDAO, affectationDAO, tx, notificationDAO, utilisateurDAO, this.notificationService);
        this.interventionService = new InterventionService(signalementDAO, affectationDAO, interventionDAO, tx, notificationDAO, utilisateurDAO, this.notificationService);
        this.statistiquesService = new StatistiquesService(signalementDAO, serviceDAO, interventionDAO, tx);

        this.server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        this.server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        registerRoutes();
    }

    private void registerRoutes() {
        server.createContext("/api/system/db-mode", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            DatabaseMode mode = DatabaseConnection.getActiveMode();
            if (mode == null) {
                mode = DatabaseConnection.initialize();
            }
            boolean evaluationMode = mode == DatabaseMode.H2;
            sendJson(ex, 200, Map.of(
                "mode", mode.name(),
                "evaluationMode", evaluationMode,
                "label", evaluationMode ? DatabaseConnection.H2_EVALUATION_LABEL : ""
            ));
        }));

        server.createContext("/api/auth/login", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Map<?, ?> body = readJson(ex, Map.class);
            var res = authService.login(str(body, "email"), str(body, "password"));
            sendJson(ex, 200, Map.of("token", res.token(), "role", res.utilisateur().getRole(), "user", res.utilisateur()));
        }));

        server.createContext("/api/auth/register", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Map<?, ?> body = readJson(ex, Map.class);
            Boolean notificationsEmail = body.get("notificationsEmail") instanceof Boolean b ? b : null;
            var res = authService.registerCitoyen(
                str(body, "nom"), str(body, "prenom"), str(body, "email"),
                str(body, "telephone"), str(body, "adresse"), str(body, "password"),
                notificationsEmail
            );
            sendJson(ex, 201, Map.of("token", res.token(), "role", res.utilisateur().getRole(), "user", res.utilisateur()));
        }));

        server.createContext("/api/auth/me", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Utilisateur u = requireAuth(ex);
            sendJson(ex, 200, u);
        }));

        server.createContext("/api/auth/logout", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (auth != null && auth.startsWith("Bearer ")) {
                authService.logout(auth.substring(7).trim());
            }
            sendJson(ex, 200, Map.of("status", "logged_out"));
        }));

        server.createContext("/api/auth/profile", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur u = requireAuth(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            Boolean inApp = body.get("notificationsInApp") instanceof Boolean b ? b : null;
            Boolean mail = body.get("notificationsEmail") instanceof Boolean b ? b : null;
            Boolean sms = body.get("notificationsSMS") instanceof Boolean b ? b : null;
            Double rayon = body.get("rayonNotification") != null ? Double.parseDouble(String.valueOf(body.get("rayonNotification"))) : null;
            Utilisateur updated = authService.updateProfile(
                u, str(body, "nom"), str(body, "prenom"), str(body, "telephone"), str(body, "adresse"),
                inApp, mail, sms, rayon
            );
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/auth/password", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur u = requireAuth(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            authService.changePassword(u, str(body, "currentPassword"), str(body, "newPassword"));
            sendJson(ex, 200, Map.of("status", "password_updated"));
        }));

        server.createContext("/api/questionnaire/active", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            sendJson(ex, 200, questionnaireService.chargerDefinitionActive());
        }));

        server.createContext("/api/signalements/public", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            List<Signalement> items = tx.inTransaction(signalementDAO::listerPublics);
            sendJson(ex, 200, items);
        }));

        server.createContext("/api/signalements/detail", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            long idSig = queryLong(ex, "idSignalement");
            Optional<Utilisateur> caller = resolveUser(ex);
            Map<String, Object> detail = tx.inTransaction(conn -> {
                Signalement s = signalementDAO.trouverParId(idSig, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
                var affOpt = affectationDAO.trouverActiveParSignalement(idSig, conn);
                boolean isPublic = s.getStatut().isVisibleCartePublique();
                boolean isAdmin = caller.map(u -> "ADMINISTRATEUR".equals(u.getRole())).orElse(false);
                boolean isOwner = caller.map(u -> Long.valueOf(u.getId()).equals(s.getIdCitoyenLie())).orElse(false);
                boolean isAssignedAgent = caller
                    .filter(u -> u instanceof Agent)
                    .map(u -> affOpt.isPresent() && affOpt.get().getIdService() == ((Agent) u).getIdService())
                    .orElse(false);
                if (!isPublic && !isAdmin && !isOwner && !isAssignedAgent) {
                    throw new SecurityException("Accès refusé à ce signalement");
                }
                var historique = signalementDAO.listerHistorique(idSig, conn);
                var interventions = interventionDAO.listerParSignalement(idSig, conn);
                var commentaires = signalementDAO.listerCommentairesDetail(idSig, conn);
                int confirmationsCount = signalementDAO.compterConfirmationsActives(idSig, conn);
                boolean hasConfirmed = caller
                    .filter(u -> "CITOYEN".equals(u.getRole()))
                    .map(u -> {
                        try {
                            return signalementDAO.citoyenAConfirme(idSig, u.getId(), conn);
                        } catch (SQLException e) {
                            return false;
                        }
                    })
                    .orElse(false);
                var reponses = signalementDAO.listerReponses(idSig, conn);
                ZoneGeographique zone = zoneDAO.listerToutes(conn).stream()
                    .filter(z -> z.getId() == s.getIdZone())
                    .findFirst()
                    .orElse(null);
                Service service = affOpt.isPresent()
                    ? serviceDAO.trouverParId(affOpt.get().getIdService(), conn).orElse(null)
                    : null;
                List<Contestation> contestations = (isOwner || isAdmin)
                    ? contestationDAO.listerToutes(conn).stream().filter(c -> c.getIdSignalement() == idSig).toList()
                    : List.of();
                var piecesJointes = pieceJointeDAO.listerParSignalement(idSig, conn);
                Map<String, Object> out = new java.util.LinkedHashMap<>();
                out.put("signalement", s);
                out.put("historique", historique);
                out.put("interventions", interventions);
                out.put("commentaires", commentaires);
                out.put("confirmationsCount", confirmationsCount);
                out.put("hasConfirmed", hasConfirmed);
                out.put("reponses", reponses);
                out.put("zone", zone);
                out.put("affectation", affOpt.orElse(null));
                out.put("service", service);
                out.put("contestations", contestations);
                out.put("piecesJointes", piecesJointes);
                return out;
            });
            sendJson(ex, 200, detail);
        }));

        server.createContext("/api/signalements/suivi-anonyme", ex -> handle(ex, () -> {
            requireMethod(ex, "POST"); // POST only: never put codeSuivi in URL
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.suivreAnonyme(str(body, "reference"), str(body, "codeSuivi"));
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/signalements/lier-anonyme", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur citoyen = requireRole(ex, "CITOYEN");
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.lierSignalementAnonyme(str(body, "reference"), str(body, "codeSuivi"), citoyen);
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/signalements/mine", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Utilisateur u = requireRole(ex, "CITOYEN");
            sendJson(ex, 200, tx.inTransaction(conn -> signalementDAO.listerParCitoyen(u.getId(), conn)));
        }));

        server.createContext("/api/signalements/service", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Agent agt = (Agent) requireRole(ex, "AGENT");
            sendJson(ex, 200, tx.inTransaction(conn -> signalementDAO.listerParService(agt.getIdService(), conn)));
        }));

        server.createContext("/api/signalements/historique", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            long idSig = queryLong(ex, "idSignalement");
            Optional<Utilisateur> caller = resolveUser(ex);
            sendJson(ex, 200, tx.inTransaction(conn -> {
                verifierAccesLectureSignalement(idSig, caller, conn);
                return signalementDAO.listerHistorique(idSig, conn);
            }));
        }));

        server.createContext("/api/signalements/confirmer", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur citoyen = requireRole(ex, "CITOYEN");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            String commentaire = str(body, "commentaire");
            tx.inTransaction(conn -> {
                Signalement s = signalementDAO.trouverParId(idSig, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
                if (!s.getStatut().isVisibleCartePublique() || s.getStatut() == StatutSignalement.RESOLU) {
                    throw new IllegalStateException("Ce signalement ne peut plus être confirmé dans son statut actuel");
                }
                if (signalementDAO.citoyenAConfirme(idSig, citoyen.getId(), conn)) {
                    throw new IllegalStateException("Vous avez déjà confirmé ce signalement");
                }
                signalementDAO.ajouterConfirmation(idSig, citoyen.getId(), commentaire, conn);
                return null;
            });
            sendJson(ex, 201, Map.of("status", "confirmed"));
        }));

        server.createContext("/api/signalements/commenter", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur u = requireAuth(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            String contenu = str(body, "contenu");
            if (contenu == null || contenu.isBlank()) throw new IllegalArgumentException("Contenu obligatoire");
            tx.inTransaction(conn -> {
                verifierAccesLectureSignalement(idSig, Optional.of(u), conn);
                signalementDAO.ajouterCommentaire(idSig, u.getId(), contenu.trim(), conn);
                return null;
            });
            sendJson(ex, 201, Map.of("status", "commented"));
        }));

        server.createContext("/api/signalements", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Optional<Utilisateur> u = resolveUser(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            @SuppressWarnings("unchecked")
            List<Map<String, String>> rawResp = (List<Map<String, String>>) body.get("reponsesQuestionnaire");
            List<ReponseQuestionnaire> reponses = rawResp == null ? List.of() : rawResp.stream()
                .map(m -> new ReponseQuestionnaire(m.get("codeQuestion"), m.get("valeurReponse")))
                .toList();
            Signalement s = signalementService.creerSignalement(
                UUID.fromString(str(body, "idOperation")),
                str(body, "titre"),
                str(body, "description"),
                TypeProbleme.valueOf(str(body, "typeProbleme")),
                Double.parseDouble(String.valueOf(body.get("latitude"))),
                Double.parseDouble(String.valueOf(body.get("longitude"))),
                str(body, "adresse"),
                Long.parseLong(String.valueOf(body.get("idZone"))),
                Boolean.TRUE.equals(body.get("creeAnonymement")),
                str(body, "codeSuivi"),
                reponses,
                u.orElse(null)
            );
            sendJson(ex, 201, s);
        }));

        server.createContext("/api/interventions/service", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Agent agt = (Agent) requireRole(ex, "AGENT");
            sendJson(ex, 200, tx.inTransaction(conn -> interventionDAO.listerParService(agt.getIdService(), conn)));
        }));

        server.createContext("/api/interventions/signalement", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Utilisateur caller = requireAuth(ex);
            long idSig = queryLong(ex, "idSignalement");
            sendJson(ex, 200, tx.inTransaction(conn -> {
                verifierAccesLectureSignalement(idSig, Optional.of(caller), conn);
                return interventionDAO.listerParSignalement(idSig, conn);
            }));
        }));

        server.createContext("/api/interventions/action", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Agent agt = (Agent) requireRole(ex, "AGENT");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            long idInt = Long.parseLong(String.valueOf(body.get("idIntervention")));
            String action = str(body, "action");
            switch (action != null ? action : "") {
                case "DEMARRER" -> interventionService.demarrerIntervention(idSig, idInt, agt);
                case "REPORTER" -> {
                    String dt = str(body, "nouvelleDate");
                    LocalDateTime nouvelleDate = (dt != null && !dt.isBlank()) ? LocalDateTime.parse(dt) : LocalDateTime.now().plusDays(1);
                    interventionService.reporterIntervention(idSig, idInt, nouvelleDate, str(body, "motif"), agt);
                }
                case "ANNULER" -> interventionService.annulerIntervention(idSig, idInt, str(body, "motif"), str(body, "travauxPartiels"), agt);
                case "TERMINER" -> interventionService.terminerIntervention(idSig, idInt, str(body, "descriptionTravaux"), str(body, "observation"), agt);
                default -> throw new IllegalArgumentException("Action intervention inconnue");
            }
            sendJson(ex, 200, Map.of("status", "ok"));
        }));

        server.createContext("/api/interventions", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Agent agt = (Agent) requireRole(ex, "AGENT");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            int duree = Integer.parseInt(String.valueOf(body.get("dureeEstimee")));
            String dt = str(body, "dateProgrammation");
            LocalDateTime dateProg = (dt != null && !dt.isBlank()) ? LocalDateTime.parse(dt) : LocalDateTime.now().plusDays(1);
            var created = interventionService.programmerIntervention(
                idSig, dateProg, duree, str(body, "nomEquipe"), str(body, "observation"), agt
            );
            sendJson(ex, 201, created);
        }));

        server.createContext("/api/contestations", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur citoyen = requireRole(ex, "CITOYEN");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            String motif = str(body, "motif");
            if (motif == null || motif.isBlank()) throw new IllegalArgumentException("Motif obligatoire");
            Contestation c = new Contestation();
            c.setIdSignalement(idSig);
            c.setIdCitoyen(citoyen.getId());
            c.setMotif(motif.trim());
            tx.inTransaction(conn -> {
                Signalement s = signalementDAO.trouverParId(idSig, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
                if (!Long.valueOf(citoyen.getId()).equals(s.getIdCitoyenLie())) {
                    throw new SecurityException("Seul le citoyen auteur peut contester ce signalement");
                }
                if (s.getStatut() != StatutSignalement.RESOLU) {
                    throw new IllegalStateException("Une contestation n'est possible que sur un signalement RESOLU");
                }
                contestationDAO.creer(c, conn);
                utilisateurDAO.trouverAdminCentralId(conn).ifPresent(adminId -> {
                    try {
                        notificationDAO.creerAppNotification(
                            adminId,
                            s.getId(),
                            null,
                            "Nouvelle contestation : " + s.getReference(),
                            "Le citoyen conteste la résolution de " + s.getReference() + " : " + c.getMotif(),
                            TypeNotification.CONTESTATION,
                            conn
                        );
                    } catch (SQLException ignored) {
                    }
                });
                return null;
            });
            sendJson(ex, 201, c);
        }));

        server.createContext("/api/admin/stats", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            requireRole(ex, "ADMINISTRATEUR");
            sendJson(ex, 200, statistiquesService.calculerGlobalesDetaillees());
        }));

        server.createContext("/api/admin/signalements", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            requireRole(ex, "ADMINISTRATEUR");
            sendJson(ex, 200, tx.inTransaction(signalementDAO::listerTous));
        }));

        server.createContext("/api/admin/valider", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.validerParAdmin(
                Long.parseLong(String.valueOf(body.get("idSignalement"))),
                Priorite.valueOf(str(body, "priorite")),
                str(body, "commentaire"),
                admin
            );
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/admin/resoudre", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.deciderResolutionParAdmin(
                Long.parseLong(String.valueOf(body.get("idSignalement"))),
                str(body, "commentaire"),
                admin,
                interventionDAO
            );
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/admin/rejeter", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.rejeterParAdmin(
                Long.parseLong(String.valueOf(body.get("idSignalement"))),
                str(body, "motif"),
                admin
            );
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/admin/doublon", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Signalement s = signalementService.marquerDoublonParAdmin(
                Long.parseLong(String.valueOf(body.get("idSignalement"))),
                Long.parseLong(String.valueOf(body.get("idOriginal"))),
                str(body, "commentaire"),
                admin
            );
            sendJson(ex, 200, s);
        }));

        server.createContext("/api/agent/stats", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Agent agt = (Agent) requireRole(ex, "AGENT");
            Map<String, Object> stats = tx.inTransaction(conn -> {
                var reports = signalementDAO.listerParService(agt.getIdService(), conn);
                var interventions = interventionDAO.listerParService(agt.getIdService(), conn);
                var service = serviceDAO.trouverParId(agt.getIdService(), conn).orElse(null);
                long enCours = interventions.stream().filter(i -> i.getStatut() == StatutIntervention.EN_COURS).count();
                long planifiees = interventions.stream().filter(i -> i.getStatut() == StatutIntervention.PLANIFIEE || i.getStatut() == StatutIntervention.REPORTEE).count();
                long terminees = interventions.stream().filter(i -> i.getStatut() == StatutIntervention.TERMINEE).count();
                long annulees = interventions.stream().filter(i -> i.getStatut() == StatutIntervention.ANNULEE).count();
                return Map.of(
                    "service", service != null ? service : Map.of("id", agt.getIdService()),
                    "totalSignalements", reports.size(),
                    "totalInterventions", interventions.size(),
                    "interventionsEnCours", enCours,
                    "interventionsPlanifiees", planifiees,
                    "interventionsTerminees", terminees,
                    "interventionsAnnulees", annulees
                );
            });
            sendJson(ex, 200, stats);
        }));

        server.createContext("/api/admin/affecter", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            var aff = affectationService.affecterAuService(
                Long.parseLong(String.valueOf(body.get("idSignalement"))),
                Long.parseLong(String.valueOf(body.get("idService"))),
                str(body, "commentaire"),
                admin
            );
            sendJson(ex, 200, aff);
        }));

        server.createContext("/api/admin/contestations/decision", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idCont = Long.parseLong(String.valueOf(body.get("idContestation")));
            boolean accepter = Boolean.TRUE.equals(body.get("accepter"));
            String decision = str(body, "decision");
            AtomicReference<Signalement> sigRef = new AtomicReference<>();
            Contestation updated = tx.inTransaction(conn -> {
                Contestation c = contestationDAO.trouverParId(idCont, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Contestation introuvable"));
                if (accepter) c.accepter(decision, admin.getId());
                else c.rejeter(decision, admin.getId());
                contestationDAO.enregistrerDecision(c, conn);

                Signalement s = signalementDAO.trouverParId(c.getIdSignalement(), conn)
                    .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
                if (accepter && s.getStatut() == StatutSignalement.RESOLU) {
                    var activeAff = affectationDAO.trouverActiveParSignalement(s.getId(), conn);
                    if (activeAff.isPresent()) {
                        affectationDAO.cloturer(activeAff.get().getId(), Timestamp.valueOf(LocalDateTime.now()), conn);
                    }
                    StatutSignalement ancien = s.getStatut();
                    s.changerStatut(StatutSignalement.VALIDE);
                    s.setDateDecision(null);
                    signalementDAO.mettreAJourStatutEtPriorite(s, conn);

                    HistoriqueStatut h = new HistoriqueStatut();
                    h.setIdSignalement(s.getId());
                    h.setIdUtilisateur(admin.getId());
                    h.setAncienStatut(ancien);
                    h.setNouveauStatut(StatutSignalement.VALIDE);
                    h.setCommentaire("Réouverture suite à contestation acceptée : " + c.getDecisionAdmin());
                    signalementDAO.enregistrerHistorique(h, conn);
                }

                notificationDAO.creerAppNotification(
                    c.getIdCitoyen(),
                    s.getId(),
                    null,
                    accepter ? "Contestation acceptée" : "Contestation rejetée",
                    (accepter
                        ? "Votre contestation sur " + s.getReference() + " a été acceptée et le dossier est réouvert : "
                        : "Votre contestation sur " + s.getReference() + " n'a pas été retenue : ")
                        + c.getDecisionAdmin(),
                    TypeNotification.CONTESTATION,
                    conn
                );
                sigRef.set(s);
                return c;
            });
            if (sigRef.get() != null) {
                notificationService.notifyContestationDecision(updated, sigRef.get(), accepter);
            }
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/admin/contestations", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            requireRole(ex, "ADMINISTRATEUR");
            sendJson(ex, 200, tx.inTransaction(contestationDAO::listerToutes));
        }));

        server.createContext("/api/admin/agents/create", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Agent created = authService.createAgentByAdmin(
                admin,
                str(body, "nom"),
                str(body, "prenom"),
                str(body, "email"),
                str(body, "telephone"),
                str(body, "matricule"),
                str(body, "fonction"),
                Long.parseLong(String.valueOf(body.get("idService"))),
                str(body, "password")
            );
            sendJson(ex, 201, created);
        }));

        server.createContext("/api/admin/agents/toggle", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur admin = requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idAgent = Long.parseLong(String.valueOf(body.get("idAgent")));
            boolean actif = Boolean.TRUE.equals(body.get("actif"));
            authService.setUserActiveByAdmin(admin, idAgent, actif);
            sendJson(ex, 200, Map.of("idAgent", idAgent, "actif", actif));
        }));

        server.createContext("/api/admin/agents", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            requireRole(ex, "ADMINISTRATEUR");
            sendJson(ex, 200, tx.inTransaction(utilisateurDAO::listerAgents));
        }));

        server.createContext("/api/admin/services/update", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSrv = Long.parseLong(String.valueOf(body.get("idService")));
            Service updated = tx.inTransaction(conn -> {
                Service srv = serviceDAO.trouverParId(idSrv, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Service introuvable"));
                srv.modifierInformations(
                    str(body, "nom"),
                    str(body, "description"),
                    str(body, "email"),
                    str(body, "telephone")
                );
                if (body.get("actif") instanceof Boolean b) srv.setActif(b);
                serviceDAO.mettreAJour(srv, conn);
                return srv;
            });
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/admin/services/toggle", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSrv = Long.parseLong(String.valueOf(body.get("idService")));
            boolean actif = Boolean.TRUE.equals(body.get("actif"));
            Service updated = tx.inTransaction(conn -> {
                Service srv = serviceDAO.trouverParId(idSrv, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Service introuvable"));
                if (actif) srv.activerService();
                else srv.desactiverService();
                serviceDAO.mettreAJour(srv, conn);
                return srv;
            });
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/admin/services/competences", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSrv = Long.parseLong(String.valueOf(body.get("idService")));
            @SuppressWarnings("unchecked")
            List<String> raw = (List<String>) body.get("competences");
            List<TypeProbleme> comps = raw == null ? List.of() : raw.stream().map(TypeProbleme::valueOf).toList();
            Service updated = tx.inTransaction(conn -> {
                serviceDAO.trouverParId(idSrv, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Service introuvable"));
                serviceDAO.definirCompetences(idSrv, comps, conn);
                return serviceDAO.trouverParId(idSrv, conn).orElseThrow();
            });
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/admin/services/zones", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            long idSrv = Long.parseLong(String.valueOf(body.get("idService")));
            @SuppressWarnings("unchecked")
            List<?> raw = (List<?>) body.get("zoneIds");
            List<Long> zids = raw == null ? List.of() : raw.stream().map(v -> Long.parseLong(String.valueOf(v))).toList();
            Service updated = tx.inTransaction(conn -> {
                serviceDAO.trouverParId(idSrv, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Service introuvable"));
                serviceDAO.definirZones(idSrv, zids, conn);
                return serviceDAO.trouverParId(idSrv, conn).orElseThrow();
            });
            sendJson(ex, 200, updated);
        }));

        server.createContext("/api/admin/services", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            Service srv = new Service();
            String nom = str(body, "nom");
            if (nom == null || nom.isBlank()) throw new IllegalArgumentException("Nom du service obligatoire");
            srv.setNom(nom.trim());
            srv.setDescription(str(body, "description"));
            srv.setEmail(str(body, "email"));
            srv.setTelephone(str(body, "telephone"));
            srv.setActif(body.get("actif") instanceof Boolean b ? b : true);
            tx.inTransaction(conn -> serviceDAO.creer(srv, conn));
            sendJson(ex, 201, srv);
        }));

        server.createContext("/api/admin/zones", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            requireRole(ex, "ADMINISTRATEUR");
            Map<?, ?> body = readJson(ex, Map.class);
            String nom = str(body, "nom");
            if (nom == null || nom.isBlank()) throw new IllegalArgumentException("Nom de zone obligatoire");
            ZoneGeographique z = new ZoneGeographique();
            z.setNom(nom.trim());
            z.setTypeZone(TypeZone.valueOf(str(body, "typeZone")));
            z.setCodePostal(str(body, "codePostal"));
            z.setDescription(str(body, "description"));
            String parentStr = str(body, "idZoneParent");
            if (parentStr != null && !parentStr.isBlank()) {
                ZoneGeographique parent = new ZoneGeographique();
                parent.setId(Long.parseLong(parentStr));
                z.setZoneParent(parent);
            }
            tx.inTransaction(conn -> zoneDAO.creer(z, conn));
            sendJson(ex, 201, z);
        }));

        server.createContext("/api/zones", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            sendJson(ex, 200, tx.inTransaction(zoneDAO::listerToutes));
        }));

        server.createContext("/api/services", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            sendJson(ex, 200, tx.inTransaction(serviceDAO::listerTous));
        }));

        server.createContext("/api/notifications/lire-tous", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur u = requireAuth(ex);
            int updated = tx.inTransaction(conn -> notificationDAO.marquerToutesLues(u.getId(), conn));
            sendJson(ex, 200, Map.of("status", "all_read", "updated", updated));
        }));

        server.createContext("/api/notifications/lire", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Utilisateur u = requireAuth(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            long idNotif = Long.parseLong(String.valueOf(body.get("idNotification")));
            tx.inTransaction(conn -> {
                notificationDAO.marquerLue(idNotif, u.getId(), conn);
                return null;
            });
            sendJson(ex, 200, Map.of("status", "read"));
        }));

        server.createContext("/api/notifications", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Utilisateur u = requireAuth(ex);
            sendJson(ex, 200, tx.inTransaction(conn -> notificationDAO.listerPourUtilisateur(u.getId(), conn)));
        }));

        server.createContext("/api/pieces-jointes/upload", ex -> handle(ex, () -> {
            requireMethod(ex, "POST");
            Optional<Utilisateur> caller = resolveUser(ex);
            Map<?, ?> body = readJson(ex, Map.class);
            long idSig = Long.parseLong(String.valueOf(body.get("idSignalement")));
            Long idInt = body.get("idIntervention") != null && !String.valueOf(body.get("idIntervention")).isBlank()
                ? Long.parseLong(String.valueOf(body.get("idIntervention")))
                : null;
            String rawCat = str(body, "categoriePieceJointe");
            CategoriePieceJointe cat = (rawCat != null && !rawCat.isBlank())
                ? CategoriePieceJointe.valueOf(rawCat)
                : (idInt != null ? CategoriePieceJointe.APRES_INTERVENTION : CategoriePieceJointe.AVANT_INTERVENTION);
            String nomFichier = str(body, "nomFichier");
            String contentType = str(body, "contentType");
            String base64Data = str(body, "base64Data");
            String description = str(body, "description");
            String codeSuivi = str(body, "codeSuivi");

            PieceJointe created = tx.inTransaction(conn -> {
                Signalement s = signalementDAO.trouverParId(idSig, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));

                if (idInt != null || cat == CategoriePieceJointe.APRES_INTERVENTION) {
                    Utilisateur u = caller.orElseThrow(() -> new SecurityException("Authentification agent requise"));
                    if (!(u instanceof Agent agt)) {
                        throw new SecurityException("Seul un agent assigné peut joindre une photo d'intervention");
                    }
                    var aff = affectationDAO.trouverActiveParSignalement(idSig, conn)
                        .orElseThrow(() -> new SecurityException("Aucune affectation active"));
                    if (agt.getIdService() == null || aff.getIdService() != agt.getIdService()) {
                        throw new SecurityException("Ce signalement n'est pas affecté à votre service");
                    }
                    if (idInt == null || interventionDAO.listerParSignalement(idSig, conn).stream().noneMatch(i -> i.getId() == idInt)) {
                        throw new IllegalArgumentException("Intervention invalide pour ce signalement");
                    }
                } else {
                    boolean isAdmin = caller.map(u -> "ADMINISTRATEUR".equals(u.getRole())).orElse(false);
                    boolean isOwner = caller.map(u -> Long.valueOf(u.getId()).equals(s.getIdCitoyenLie())).orElse(false);
                    boolean isAnonCreator = s.isCreeAnonymement()
                        && codeSuivi != null && !codeSuivi.isBlank()
                        && SecurityUtil.verifyTrackingCodeConstantTime(codeSuivi, s.getCodeSuiviHash());
                    if (!isAdmin && !isOwner && !isAnonCreator) {
                        throw new SecurityException("Ajout de pièce jointe non autorisé sur ce signalement");
                    }
                }

                PieceJointeStorage.StoredFile stored;
                try {
                    stored = PieceJointeStorage.storeBase64Image(idSig, nomFichier, contentType, base64Data);
                } catch (IOException ioe) {
                    throw new IllegalStateException("Erreur de stockage de la pièce jointe : " + ioe.getMessage(), ioe);
                }
                PieceJointe pj = new PieceJointe();
                pj.setIdSignalement(idSig);
                pj.setIdIntervention(idInt);
                pj.setIdAuteur(caller.map(Utilisateur::getId).orElse(null));
                pj.setNomFichier(stored.cleanName());
                pj.setCheminFichier(stored.relativePath());
                pj.setTypeFichier(TypeFichier.IMAGE);
                pj.setDescription(description != null && !description.isBlank() ? description.trim() : null);
                pj.setCategoriePieceJointe(cat);
                pieceJointeDAO.creer(pj, conn);
                return pj;
            });
            sendJson(ex, 201, created);
        }));

        server.createContext("/api/pieces-jointes/list", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            long idSig = queryLong(ex, "idSignalement");
            Optional<Utilisateur> caller = resolveUser(ex);
            sendJson(ex, 200, tx.inTransaction(conn -> {
                verifierAccesLectureSignalement(idSig, caller, conn);
                return pieceJointeDAO.listerParSignalement(idSig, conn);
            }));
        }));

        server.createContext("/api/pieces-jointes/content", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            long idPj = queryLong(ex, "idPieceJointe");
            Optional<Utilisateur> caller = resolveUser(ex);
            Map<String, Object> payload = tx.inTransaction(conn -> {
                PieceJointe pj = pieceJointeDAO.trouverParId(idPj, conn)
                    .orElseThrow(() -> new IllegalArgumentException("Pièce jointe introuvable"));
                verifierAccesLectureSignalement(pj.getIdSignalement(), caller, conn);
                try {
                    String dataUrl = PieceJointeStorage.readAsDataUrl(pj.getCheminFichier());
                    return Map.of(
                        "id", pj.getId(),
                        "nomFichier", pj.getNomFichier(),
                        "dataUrl", dataUrl
                    );
                } catch (IOException ioe) {
                    throw new IllegalStateException(ioe.getMessage(), ioe);
                }
            });
            sendJson(ex, 200, payload);
        }));

        server.createContext("/api/geo/autocomplete", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            String text = queryStringOpt(ex, "text");
            Double lat = queryDoubleOpt(ex, "lat");
            Double lng = queryDoubleOpt(ex, "lng");
            Integer limit = queryIntOpt(ex, "limit");
            List<ZoneGeographique> zones = loadZonesSafely();
            sendJson(ex, 200, geoapifyService.autocomplete(text, lat, lng, limit, zones));
        }));

        server.createContext("/api/geo/geocode", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            String text = queryStringOpt(ex, "text");
            Integer limit = queryIntOpt(ex, "limit");
            List<ZoneGeographique> zones = loadZonesSafely();
            sendJson(ex, 200, geoapifyService.forwardGeocode(text, limit, zones));
        }));

        server.createContext("/api/geo/reverse", ex -> handle(ex, () -> {
            requireMethod(ex, "GET");
            Double lat = queryDoubleOpt(ex, "lat");
            Double lng = queryDoubleOpt(ex, "lng");
            if (lat == null || lng == null) {
                throw new IllegalArgumentException("Paramètres lat et lng requis");
            }
            List<ZoneGeographique> zones = loadZonesSafely();
            sendJson(ex, 200, geoapifyService.reverseGeocode(lat, lng, zones));
        }));
    }

    public void start() {
        server.start();
    }

    public void stop() {
        server.stop(0);
    }

    @FunctionalInterface
    private interface HandlerAction {
        void run() throws Exception;
    }

    private void handle(HttpExchange ex, HandlerAction action) throws IOException {
        try {
            action.run();
        } catch (SecurityException se) {
            sendJson(ex, 403, Map.of("error", se.getMessage()));
        } catch (IllegalArgumentException iae) {
            sendJson(ex, 400, Map.of("error", iae.getMessage()));
        } catch (IllegalStateException ise) {
            sendJson(ex, 409, Map.of("error", ise.getMessage()));
        } catch (SQLException sqle) {
            String msg = sqle.getMessage();
            String detail = (msg != null && !msg.isBlank())
                ? "Erreur base de données : " + msg
                : "Erreur base de données";
            sendJson(ex, 500, Map.of("error", detail));
        } catch (Exception e) {
            sendJson(ex, 500, Map.of("error", "Erreur interne serveur"));
        }
    }

    private long queryLong(HttpExchange ex, String param) {
        String val = queryStringOpt(ex, param);
        if (val != null && !val.isBlank()) {
            return Long.parseLong(val);
        }
        throw new IllegalArgumentException("Paramètre requis : " + param);
    }

    private String queryStringOpt(HttpExchange ex, String param) {
        String query = ex.getRequestURI().getQuery();
        if (query != null) {
            for (String pair : query.split("&")) {
                String[] kv = pair.split("=", 2);
                if (kv.length == 2 && kv[0].equals(param)) {
                    return URLDecoder.decode(kv[1], StandardCharsets.UTF_8);
                }
            }
        }
        return null;
    }

    private Double queryDoubleOpt(HttpExchange ex, String param) {
        String raw = queryStringOpt(ex, param);
        if (raw == null || raw.isBlank()) return null;
        try {
            return Double.parseDouble(raw.trim());
        } catch (NumberFormatException exNfe) {
            throw new IllegalArgumentException("Paramètre numérique invalide : " + param);
        }
    }

    private Integer queryIntOpt(HttpExchange ex, String param) {
        String raw = queryStringOpt(ex, param);
        if (raw == null || raw.isBlank()) return null;
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException exNfe) {
            throw new IllegalArgumentException("Paramètre entier invalide : " + param);
        }
    }

    private List<ZoneGeographique> loadZonesSafely() {
        try {
            return tx.inTransaction(zoneDAO::listerToutes);
        } catch (SQLException ex) {
            return List.of();
        }
    }

    private Optional<Utilisateur> resolveUser(HttpExchange ex) throws SQLException {
        String auth = ex.getRequestHeaders().getFirst("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) {
            return authService.resolveSession(auth.substring(7).trim());
        }
        return Optional.empty();
    }

    private Utilisateur requireAuth(HttpExchange ex) throws SQLException {
        return resolveUser(ex).orElseThrow(() -> new SecurityException("Authentification requise"));
    }

    private Utilisateur requireRole(HttpExchange ex, String role) throws SQLException {
        Utilisateur u = requireAuth(ex);
        if (!role.equals(u.getRole())) {
            throw new SecurityException("Rôle insuffisant : " + role + " requis");
        }
        return u;
    }

    private Signalement verifierAccesLectureSignalement(long idSig, Optional<Utilisateur> caller, Connection conn) throws SQLException {
        Signalement s = signalementDAO.trouverParId(idSig, conn)
            .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
        boolean isPublic = s.getStatut().isVisibleCartePublique();
        boolean isAdmin = caller.map(u -> "ADMINISTRATEUR".equals(u.getRole())).orElse(false);
        boolean isOwner = caller.map(u -> Long.valueOf(u.getId()).equals(s.getIdCitoyenLie())).orElse(false);
        if (isPublic || isAdmin || isOwner) {
            return s;
        }
        var affOpt = affectationDAO.trouverActiveParSignalement(idSig, conn);
        boolean isAssignedAgent = caller
            .filter(u -> u instanceof Agent)
            .map(u -> affOpt.isPresent() && ((Agent) u).getIdService() != null
                && affOpt.get().getIdService() == ((Agent) u).getIdService())
            .orElse(false);
        if (!isAssignedAgent) {
            throw new SecurityException("Accès refusé à ce signalement");
        }
        return s;
    }

    private void requireMethod(HttpExchange ex, String method) {
        if (!method.equalsIgnoreCase(ex.getRequestMethod())) {
            throw new IllegalArgumentException("Méthode HTTP non supportée");
        }
    }

    private <T> T readJson(HttpExchange ex, Class<T> type) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            return mapper.readValue(is, type);
        }
    }

    private String str(Map<?, ?> m, String key) {
        Object v = m.get(key);
        return v == null ? null : String.valueOf(v);
    }

    private void sendJson(HttpExchange ex, int status, Object payload) throws IOException {
        byte[] bytes = mapper.writeValueAsBytes(payload);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    public static void main(String[] args) throws IOException {
        try {
            DatabaseConnection.initialize();
        } catch (SQLException ex) {
            System.err.println("[CiviTrack DB] Erreur d'initialisation de la base de données : " + ex.getMessage());
            System.exit(1);
            return;
        }
        int port = AppConfig.getBackendPort();
        CiviTrackHttpServer http = new CiviTrackHttpServer(port);
        http.start();
        System.out.println("CiviTrack HTTP Backend démarré sur le port " + port);
    }
}
