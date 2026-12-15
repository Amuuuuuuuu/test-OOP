package tn.civitrack.service;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.InterventionDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.Agent;
import tn.civitrack.model.HistoriqueStatut;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.enums.StatutIntervention;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeNotification;

public class InterventionService {
    private final SignalementDAO signalementDAO;
    private final AffectationDAO affectationDAO;
    private final InterventionDAO interventionDAO;
    private final TransactionManager tx;
    private final NotificationDAO notificationDAO;
    private final JdbcUtilisateurDAO utilisateurDAO;
    private final NotificationService notificationService;

    public InterventionService(
        SignalementDAO signalementDAO,
        AffectationDAO affectationDAO,
        InterventionDAO interventionDAO,
        TransactionManager tx
    ) {
        this(signalementDAO, affectationDAO, interventionDAO, tx, null, null, null);
    }

    public InterventionService(
        SignalementDAO signalementDAO,
        AffectationDAO affectationDAO,
        InterventionDAO interventionDAO,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO
    ) {
        this(signalementDAO, affectationDAO, interventionDAO, tx, notificationDAO, utilisateurDAO, null);
    }

    public InterventionService(
        SignalementDAO signalementDAO,
        AffectationDAO affectationDAO,
        InterventionDAO interventionDAO,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO,
        NotificationService notificationService
    ) {
        this.signalementDAO = signalementDAO;
        this.affectationDAO = affectationDAO;
        this.interventionDAO = interventionDAO;
        this.tx = tx;
        this.notificationDAO = notificationDAO;
        this.utilisateurDAO = utilisateurDAO;
        this.notificationService = notificationService;
    }

    public Intervention programmerIntervention(
        long idSignalement,
        LocalDateTime date,
        int dureeMinutes,
        String nomEquipe,
        String observation,
        Agent agent
    ) throws SQLException {
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        Intervention created = tx.inTransaction(conn -> {
            Affectation aff = verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = new Intervention();
            i.setIdAffectation(aff.getId());
            i.setIdSignalement(idSignalement);
            i.setIdAgentResponsable(agent.getId());
            i.setDateProgrammation(date);
            i.setDureeEstimee(dureeMinutes);
            i.setNomEquipe(nomEquipe);
            i.enregistrerTravaux(null, observation);
            interventionDAO.creer(i, conn);
            Signalement sig = synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention programmée", conn);
            if (notificationDAO != null && sig.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    sig.getIdCitoyenLie(),
                    sig.getId(),
                    i.getId(),
                    "Intervention programmée",
                    "Une intervention (" + (nomEquipe != null ? nomEquipe : "équipe terrain") + ") est planifiée sur " + sig.getReference() + ".",
                    TypeNotification.PROGRAMMATION,
                    conn
                );
            }
            sigRef.set(sig);
            return i;
        });

        if (notificationService != null && sigRef.get() != null) {
            Signalement sig = sigRef.get();
            notificationService.notifyInterventionUpdated(
                sig,
                created,
                TypeNotification.PROGRAMMATION,
                "Intervention programmée — " + sig.getReference(),
                "Une intervention (" + (nomEquipe != null ? nomEquipe : "équipe terrain") + ") est planifiée sur " + sig.getReference() + ".",
                false
            );
        }
        return created;
    }

    public void demarrerIntervention(long idSignalement, long idIntervention, Agent agent) throws SQLException {
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        AtomicReference<Intervention> intRef = new AtomicReference<>();
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.demarrerIntervention();
            interventionDAO.mettreAJourEtat(i, conn);
            Signalement sig = synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention démarrée", conn);
            if (notificationDAO != null && sig.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    sig.getIdCitoyenLie(),
                    sig.getId(),
                    i.getId(),
                    "Intervention en cours",
                    "Les travaux ont démarré sur votre signalement " + sig.getReference() + ".",
                    TypeNotification.CHANGEMENT_STATUT,
                    conn
                );
            }
            sigRef.set(sig);
            intRef.set(i);
            return null;
        });

        if (notificationService != null && sigRef.get() != null && intRef.get() != null) {
            Signalement sig = sigRef.get();
            notificationService.notifyInterventionUpdated(
                sig,
                intRef.get(),
                TypeNotification.CHANGEMENT_STATUT,
                "Intervention en cours — " + sig.getReference(),
                "Les travaux ont démarré sur votre signalement " + sig.getReference() + ".",
                false
            );
        }
    }

    public void reporterIntervention(long idSignalement, long idIntervention, LocalDateTime nouvelleDate, String motif, Agent agent) throws SQLException {
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        AtomicReference<Intervention> intRef = new AtomicReference<>();
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.reporterIntervention(nouvelleDate, motif);
            interventionDAO.mettreAJourEtat(i, conn);
            Signalement sig = synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention reportée", conn);
            if (notificationDAO != null && sig.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    sig.getIdCitoyenLie(),
                    sig.getId(),
                    i.getId(),
                    "Intervention reportée",
                    "L'intervention sur " + sig.getReference() + " a été reportée" + (motif != null && !motif.isBlank() ? " : " + motif : "."),
                    TypeNotification.CHANGEMENT_STATUT,
                    conn
                );
            }
            sigRef.set(sig);
            intRef.set(i);
            return null;
        });

        if (notificationService != null && sigRef.get() != null && intRef.get() != null) {
            Signalement sig = sigRef.get();
            notificationService.notifyInterventionUpdated(
                sig,
                intRef.get(),
                TypeNotification.CHANGEMENT_STATUT,
                "Intervention reportée — " + sig.getReference(),
                "L'intervention sur " + sig.getReference() + " a été reportée" + (motif != null && !motif.isBlank() ? " : " + motif : "."),
                false
            );
        }
    }

    public void annulerIntervention(long idSignalement, long idIntervention, String motif, String travauxPartiels, Agent agent) throws SQLException {
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        AtomicReference<Intervention> intRef = new AtomicReference<>();
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            if (travauxPartiels != null) i.enregistrerTravaux(travauxPartiels, i.getObservation());
            i.annulerIntervention(motif);
            interventionDAO.mettreAJourEtat(i, conn);
            Signalement sig = synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention annulée", conn);
            if (notificationDAO != null && sig.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    sig.getIdCitoyenLie(),
                    sig.getId(),
                    i.getId(),
                    "Intervention annulée",
                    "L'intervention sur " + sig.getReference() + " a été annulée" + (motif != null && !motif.isBlank() ? " : " + motif : "."),
                    TypeNotification.CHANGEMENT_STATUT,
                    conn
                );
            }
            sigRef.set(sig);
            intRef.set(i);
            return null;
        });

        if (notificationService != null && sigRef.get() != null && intRef.get() != null) {
            Signalement sig = sigRef.get();
            notificationService.notifyInterventionUpdated(
                sig,
                intRef.get(),
                TypeNotification.CHANGEMENT_STATUT,
                "Intervention annulée — " + sig.getReference(),
                "L'intervention sur " + sig.getReference() + " a été annulée" + (motif != null && !motif.isBlank() ? " : " + motif : "."),
                false
            );
        }
    }

    public void terminerIntervention(long idSignalement, long idIntervention, String descriptionTravaux, String observation, Agent agent) throws SQLException {
        AtomicReference<Signalement> sigRef = new AtomicReference<>();
        AtomicReference<Intervention> intRef = new AtomicReference<>();
        tx.inTransaction(conn -> {
            verifierAccesAgent(idSignalement, agent, conn);
            Intervention i = trouver(idSignalement, idIntervention, conn);
            i.enregistrerTravaux(descriptionTravaux, observation);
            i.terminerIntervention();
            interventionDAO.mettreAJourEtat(i, conn);
            // Terminer une intervention ne passe JAMAIS automatiquement le Signalement à RESOLU
            Signalement sig = synchroniserStatutSignalement(idSignalement, agent.getId(), "Intervention terminée — en attente de décision de résolution", conn);
            if (notificationDAO != null) {
                if (sig.getIdCitoyenLie() != null) {
                    notificationDAO.creerAppNotification(
                        sig.getIdCitoyenLie(),
                        sig.getId(),
                        i.getId(),
                        "Intervention terminée",
                        "Les travaux sur " + sig.getReference() + " sont terminés. En attente de validation finale par l'administrateur.",
                        TypeNotification.CHANGEMENT_STATUT,
                        conn
                    );
                }
                if (utilisateurDAO != null) {
                    utilisateurDAO.trouverAdminCentralId(conn).ifPresent(adminId -> {
                        try {
                            notificationDAO.creerAppNotification(
                                adminId,
                                sig.getId(),
                                i.getId(),
                                "Intervention terminée : " + sig.getReference(),
                                "Une intervention est terminée sur " + sig.getReference() + " et attend la décision de résolution.",
                                TypeNotification.CHANGEMENT_STATUT,
                                conn
                            );
                        } catch (SQLException ignored) {
                        }
                    });
                }
            }
            sigRef.set(sig);
            intRef.set(i);
            return null;
        });

        if (notificationService != null && sigRef.get() != null && intRef.get() != null) {
            Signalement sig = sigRef.get();
            notificationService.notifyInterventionUpdated(
                sig,
                intRef.get(),
                TypeNotification.CHANGEMENT_STATUT,
                "Intervention terminée — " + sig.getReference(),
                "Les travaux sur " + sig.getReference() + " sont terminés. En attente de validation finale par l'administrateur.",
                true
            );
        }
    }

    public static StatutSignalement calculerStatutAgrege(List<Intervention> interventions) {
        boolean anyRunning = interventions.stream().anyMatch(i -> i.getStatut() == StatutIntervention.EN_COURS);
        if (anyRunning) return StatutSignalement.EN_COURS_INTERVENTION;
        boolean anyPlanned = interventions.stream().anyMatch(i -> i.getStatut() == StatutIntervention.PLANIFIEE || i.getStatut() == StatutIntervention.REPORTEE);
        if (anyPlanned) return StatutSignalement.INTERVENTION_PROGRAMMEE;
        return StatutSignalement.AFFECTE_AU_SERVICE_COMPETENT;
    }

    private Signalement synchroniserStatutSignalement(long idSignalement, long actorId, String commentaire, Connection conn) throws SQLException {
        Signalement sig = signalementDAO.trouverParId(idSignalement, conn)
            .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
        List<Intervention> list = interventionDAO.listerParSignalement(idSignalement, conn);
        StatutSignalement cible = calculerStatutAgrege(list);
        if (sig.getStatut() != cible) {
            StatutSignalement ancien = sig.getStatut();
            sig.changerStatut(cible);
            signalementDAO.mettreAJourStatutEtPriorite(sig, conn);

            HistoriqueStatut h = new HistoriqueStatut();
            h.setIdSignalement(idSignalement);
            h.setIdUtilisateur(actorId);
            h.setAncienStatut(ancien);
            h.setNouveauStatut(cible);
            h.setCommentaire(commentaire);
            signalementDAO.enregistrerHistorique(h, conn);
        }
        return sig;
    }

    private Affectation verifierAccesAgent(long idSignalement, Agent agent, Connection conn) throws SQLException {
        if (agent == null || agent.getIdService() == null) {
            throw new SecurityException("Agent ou service invalide");
        }
        Affectation aff = affectationDAO.trouverActiveParSignalement(idSignalement, conn)
            .orElseThrow(() -> new IllegalStateException("Aucune affectation active sur ce signalement"));
        if (aff.getIdService() != agent.getIdService()) {
            throw new SecurityException("Un agent ne peut intervenir que sur les dossiers de son Service");
        }
        return aff;
    }

    private Intervention trouver(long idSignalement, long idIntervention, Connection conn) throws SQLException {
        return interventionDAO.listerParSignalement(idSignalement, conn).stream()
            .filter(i -> i.getId() == idIntervention)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Intervention introuvable"));
    }
}
