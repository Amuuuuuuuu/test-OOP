package tn.civitrack.service;

import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.Utilisateur;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeNotification;

public class AffectationService {
    private final SignalementDAO signalementDAO;
    private final ServiceDAO serviceDAO;
    private final AffectationDAO affectationDAO;
    private final TransactionManager tx;
    private final NotificationDAO notificationDAO;
    private final JdbcUtilisateurDAO utilisateurDAO;
    private final NotificationService notificationService;

    public AffectationService(SignalementDAO signalementDAO, ServiceDAO serviceDAO, AffectationDAO affectationDAO, TransactionManager tx) {
        this(signalementDAO, serviceDAO, affectationDAO, tx, null, null, null);
    }

    public AffectationService(
        SignalementDAO signalementDAO,
        ServiceDAO serviceDAO,
        AffectationDAO affectationDAO,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO
    ) {
        this(signalementDAO, serviceDAO, affectationDAO, tx, notificationDAO, utilisateurDAO, null);
    }

    public AffectationService(
        SignalementDAO signalementDAO,
        ServiceDAO serviceDAO,
        AffectationDAO affectationDAO,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO,
        NotificationService notificationService
    ) {
        this.signalementDAO = signalementDAO;
        this.serviceDAO = serviceDAO;
        this.affectationDAO = affectationDAO;
        this.tx = tx;
        this.notificationDAO = notificationDAO;
        this.utilisateurDAO = utilisateurDAO;
        this.notificationService = notificationService;
    }

    public Affectation affecterAuService(long idSignalement, long idService, String commentaire, Utilisateur admin) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut affecter un signalement");
        }
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        AtomicReference<Service> srvRef = new AtomicReference<>();
        AtomicReference<List<Long>> agentIdsRef = new AtomicReference<>(List.of());

        Affectation created = tx.inTransaction(conn -> {
            Signalement sig = signalementDAO.trouverParId(idSignalement, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
            Service srv = serviceDAO.trouverParId(idService, conn)
                .orElseThrow(() -> new IllegalArgumentException("Service introuvable"));

            if (!srv.isActif()) throw new IllegalStateException("Service inactif");
            if (!srv.getCompetences().contains(sig.getTypeProbleme())) {
                throw new IllegalStateException("Compétence manquante pour " + sig.getTypeProbleme());
            }
            if (!srv.getZoneIds().contains(sig.getIdZone())) {
                throw new IllegalStateException("Zone non couverte par ce service");
            }
            if (sig.getStatut() != StatutSignalement.VALIDE && sig.getStatut() != StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT) {
                throw new IllegalStateException("Statut incompatible avec l'affectation : " + sig.getStatut());
            }

            var active = affectationDAO.trouverActiveParSignalement(sig.getId(), conn);
            if (active.isPresent()) {
                affectationDAO.cloturer(active.get().getId(), Timestamp.valueOf(LocalDateTime.now()), conn);
            }

            Affectation aff = new Affectation();
            aff.setIdSignalement(sig.getId());
            aff.setIdService(srv.getId());
            aff.setIdAdministrateur(admin.getId());
            aff.modifierCommentaire(commentaire);
            affectationDAO.creer(aff, conn);

            StatutSignalement ancien = sig.getStatut();
            sig.changerStatut(StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT);
            signalementDAO.mettreAJourStatutEtPriorite(sig, conn);

            HistoriqueStatut h = new HistoriqueStatut();
            h.setIdSignalement(sig.getId());
            h.setIdUtilisateur(admin.getId());
            h.setAncienStatut(ancien);
            h.setNouveauStatut(StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT);
            h.setCommentaire(commentaire != null ? commentaire : "Affecté à " + srv.getNom());
            signalementDAO.enregistrerHistorique(h, conn);

            List<Long> agentIds = utilisateurDAO != null
                ? utilisateurDAO.listerAgentIdsParService(srv.getId(), conn)
                : List.of();
            if (notificationDAO != null) {
                if (sig.getIdCitoyenLie() != null) {
                    notificationDAO.creerAppNotification(
                        sig.getIdCitoyenLie(),
                        sig.getId(),
                        null,
                        "Signalement affecté",
                        "Votre signalement " + sig.getReference() + " a été affecté au service " + srv.getNom() + ".",
                        TypeNotification.AFFECTATION,
                        conn
                    );
                }
                for (Long agentId : agentIds) {
                    notificationDAO.creerAppNotification(
                        agentId,
                        sig.getId(),
                        null,
                        "Nouveau dossier affecté : " + sig.getReference(),
                        sig.getTitre() + " — " + (sig.getAdresse() != null ? sig.getAdresse() : ""),
                        TypeNotification.AFFECTATION,
                        conn
                    );
                }
            }
            sigRef.set(sig);
            srvRef.set(srv);
            agentIdsRef.set(agentIds);
            return aff;
        });

        if (notificationService != null) {
            notificationService.notifyReportAssigned(sigRef.get(), srvRef.get(), created, agentIdsRef.get());
        }
        return created;
    }
}
