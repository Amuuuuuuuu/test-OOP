package tn.civitrack.service;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import tn.civitrack.dao.AffectationDAO;
import tn.civitrack.dao.JdbcUtilisateurDAO;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.ServiceDAO;
import tn.civitrack.dao.SignalementDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.Utilisateur;
import tn.civitrack.model.enums.Priorite;
import tn.civitrack.model.enums.StatutSignalement;
import tn.civitrack.model.enums.TypeNotification;

public class SignalementService {
    private final SignalementDAO signalementDAO;
    private final QuestionnaireService questionnaireService;
    private final TransactionManager tx;
    private final NotificationDAO notificationDAO;
    private final JdbcUtilisateurDAO utilisateurDAO;
    private final NotificationService notificationService;

    public SignalementService(SignalementDAO signalementDAO, QuestionnaireService questionnaireService, TransactionManager tx) {
        this(signalementDAO, questionnaireService, tx, null, null, null);
    }

    public SignalementService(
        SignalementDAO signalementDAO,
        QuestionnaireService questionnaireService,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO
    ) {
        this(signalementDAO, questionnaireService, tx, notificationDAO, utilisateurDAO, null);
    }

    public SignalementService(
        SignalementDAO signalementDAO,
        QuestionnaireService questionnaireService,
        TransactionManager tx,
        NotificationDAO notificationDAO,
        JdbcUtilisateurDAO utilisateurDAO,
        NotificationService notificationService
    ) {
        this.signalementDAO = signalementDAO;
        this.questionnaireService = questionnaireService;
        this.tx = tx;
        this.notificationDAO = notificationDAO;
        this.utilisateurDAO = utilisateurDAO;
        this.notificationService = notificationService;
    }

    public Signalement creerSignalement(
        UUID idOperation,
        String titre,
        String description,
        tn.civitrack.model.enums.TypeProbleme typeProbleme,
        double latitude,
        double longitude,
        String adresse,
        long idZone,
        boolean creeAnonymement,
        String codeSuiviClair,
        List<tn.civitrack.model.ReponseQuestionnaire> reponses,
        Utilisateur acteurAuthentifie
    ) throws SQLException {
        if (idOperation == null) throw new IllegalArgumentException("idOperation obligatoire");

        AtomicBoolean createdNew = new AtomicBoolean(false);
        Signalement result = tx.inTransaction(conn -> {
            // 1. Idempotence check BEFORE payload validation (Control Flow V12)
            var existingOpt = signalementDAO.trouverParIdOperation(idOperation, conn);
            if (existingOpt.isPresent()) {
                Signalement existing = existingOpt.get();
                if (existing.isCreeAnonymement()) {
                    if (!SecurityUtil.verifyTrackingCodeConstantTime(codeSuiviClair, existing.getCodeSuiviHash())) {
                        throw new SecurityException("Accès non confirmé pour ce signalement anonyme");
                    }
                } else if (acteurAuthentifie == null || !Long.valueOf(acteurAuthentifie.getId()).equals(existing.getIdCitoyenLie())) {
                    throw new SecurityException("Accès non autorisé à ce signalement");
                }
                return existing;
            }

            // 2. Questionnaire validation & suggested priority
            var def = questionnaireService.chargerDefinitionActive();
            Priorite suggested = questionnaireService.calculerPrioriteSuggeree(reponses, def);

            boolean anon = creeAnonymement || acteurAuthentifie == null || !"CITOYEN".equals(acteurAuthentifie.getRole());
            Signalement s = new Signalement();
            s.setIdOperation(idOperation);
            s.setReference("CT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
            s.setIdZone(idZone);
            s.setTitre(titre);
            s.modifierDescription(description);
            s.setTypeProbleme(typeProbleme);
            s.setLatitude(latitude);
            s.setLongitude(longitude);
            s.setAdresse(adresse);
            s.setPrioriteSuggeree(suggested);
            s.changerStatut(StatutSignalement.EN_ATTENTE_VALIDATION);
            s.setCreeAnonymement(anon);
            if (anon) {
                s.setIdCitoyenLie(null);
                s.setCodeSuiviHash(SecurityUtil.sha256TrackingCode(codeSuiviClair));
            } else {
                s.setIdCitoyenLie(acteurAuthentifie.getId());
            }

            long id = signalementDAO.enregistrer(s, conn);
            signalementDAO.enregistrerReponses(id, reponses, conn);
            createdNew.set(true);

            tn.civitrack.model.HistoriqueStatut h = new tn.civitrack.model.HistoriqueStatut();
            h.setIdSignalement(id);
            h.setIdUtilisateur(anon ? null : acteurAuthentifie.getId());
            h.setAncienStatut(null);
            h.setNouveauStatut(StatutSignalement.EN_ATTENTE_VALIDATION);
            h.setCommentaire(anon ? "Création anonyme" : "Création citoyen");
            signalementDAO.enregistrerHistorique(h, conn);

            if (notificationDAO != null && utilisateurDAO != null) {
                utilisateurDAO.trouverAdminCentralId(conn).ifPresent(adminId -> {
                    try {
                        notificationDAO.creerAppNotification(
                            adminId,
                            s.getId(),
                            null,
                            "Nouveau signalement : " + s.getReference(),
                            s.getTitre() + " (" + s.getTypeProbleme().name() + ") — en attente de validation.",
                            TypeNotification.CHANGEMENT_STATUT,
                            conn
                        );
                    } catch (SQLException ignored) {
                    }
                });
            }

            return s;
        });

        if (notificationService != null && createdNew.get()) {
            notificationService.notifyReportCreated(result, acteurAuthentifie, true);
        }
        return result;
    }

    public Signalement suivreAnonyme(String reference, String codeSuivi) throws SQLException {
        return tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParReference(reference.trim().toUpperCase(), conn)
                .orElseThrow(() -> new SecurityException("Référence ou code secret invalide"));
            if (!s.isCreeAnonymement() || !SecurityUtil.verifyTrackingCodeConstantTime(codeSuivi, s.getCodeSuiviHash())) {
                throw new SecurityException("Référence ou code secret invalide");
            }
            return s;
        });
    }

    public Signalement lierSignalementAnonyme(String reference, String codeSuivi, Utilisateur citoyen) throws SQLException {
        if (citoyen == null || !"CITOYEN".equals(citoyen.getRole())) {
            throw new SecurityException("Action réservée au Citoyen");
        }
        return tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParReference(reference.trim().toUpperCase(), conn)
                .orElseThrow(() -> new SecurityException("Référence ou code secret invalide"));
            if (!s.isCreeAnonymement() || !SecurityUtil.verifyTrackingCodeConstantTime(codeSuivi, s.getCodeSuiviHash())) {
                throw new SecurityException("Référence ou code secret invalide");
            }
            if (s.getIdCitoyenLie() != null && s.getIdCitoyenLie() != citoyen.getId()) {
                throw new IllegalStateException("Signalement déjà rattaché à un autre citoyen");
            }
            signalementDAO.lierCitoyen(s.getId(), citoyen.getId(), conn);
            s.setIdCitoyenLie(citoyen.getId());
            return s;
        });
    }

    public Signalement validerParAdmin(long idSignalement, Priorite prioriteFinale, String commentaire, Utilisateur admin) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut valider");
        }
        Signalement updated = tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParId(idSignalement, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
            StatutSignalement ancien = s.getStatut();
            s.valider();
            s.definirPrioriteFinale(prioriteFinale);
            signalementDAO.mettreAJourStatutEtPriorite(s, conn);

            tn.civitrack.model.HistoriqueStatut h = new tn.civitrack.model.HistoriqueStatut();
            h.setIdSignalement(s.getId());
            h.setIdUtilisateur(admin.getId());
            h.setAncienStatut(ancien);
            h.setNouveauStatut(StatutSignalement.VALIDE);
            h.setCommentaire(commentaire);
            signalementDAO.enregistrerHistorique(h, conn);
            if (notificationDAO != null && s.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    s.getIdCitoyenLie(),
                    s.getId(),
                    null,
                    "Signalement validé",
                    "Votre signalement " + s.getReference() + " a été validé (priorité " + s.getPriorite().name() + ").",
                    TypeNotification.VALIDATION,
                    conn
                );
            }
            return s;
        });
        if (notificationService != null) {
            notificationService.notifyReportStatusChanged(
                updated,
                TypeNotification.VALIDATION,
                "Signalement validé — " + updated.getReference(),
                "Votre signalement " + updated.getReference() + " a été validé (priorité " + updated.getPriorite().name() + ").",
                "Référence : " + updated.getReference() + " • Statut : Validé"
            );
        }
        return updated;
    }

    public Signalement deciderResolutionParAdmin(long idSignalement, String commentaire, Utilisateur admin, tn.civitrack.dao.InterventionDAO interventionDAO) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut marquer un signalement RESOLU");
        }
        Signalement updated = tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParId(idSignalement, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
            var interventions = interventionDAO.listerParSignalement(s.getId(), conn);
            boolean hasTerminee = interventions.stream().anyMatch(i -> i.getStatut() == tn.civitrack.model.enums.StatutIntervention.TERMINEE);
            boolean hasActive = interventions.stream().anyMatch(i -> i.getStatut().isActive());
            if (!hasTerminee || hasActive) {
                throw new IllegalStateException("Une intervention terminée sans intervention active est requise avant résolution");
            }
            StatutSignalement ancien = s.getStatut();
            s.changerStatut(StatutSignalement.RESOLU);
            s.setDateDecision(java.time.LocalDateTime.now());
            signalementDAO.mettreAJourStatutEtPriorite(s, conn);

            tn.civitrack.model.HistoriqueStatut h = new tn.civitrack.model.HistoriqueStatut();
            h.setIdSignalement(s.getId());
            h.setIdUtilisateur(admin.getId());
            h.setAncienStatut(ancien);
            h.setNouveauStatut(StatutSignalement.RESOLU);
            h.setCommentaire(commentaire != null ? commentaire : "Résolution confirmée par l'administrateur");
            signalementDAO.enregistrerHistorique(h, conn);
            if (notificationDAO != null && s.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    s.getIdCitoyenLie(),
                    s.getId(),
                    null,
                    "Signalement résolu",
                    "Votre signalement " + s.getReference() + " a été déclaré résolu par l'administration.",
                    TypeNotification.RESOLUTION,
                    conn
                );
            }
            return s;
        });
        if (notificationService != null) {
            notificationService.notifyReportStatusChanged(
                updated,
                TypeNotification.RESOLUTION,
                "Signalement résolu — " + updated.getReference(),
                "Votre signalement " + updated.getReference() + " a été déclaré résolu par l'administration.",
                "Référence : " + updated.getReference() + " • Statut : Résolu"
            );
        }
        return updated;
    }

    public Signalement rejeterParAdmin(long idSignalement, String motif, Utilisateur admin) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut rejeter un signalement");
        }
        if (motif == null || motif.isBlank()) {
            throw new IllegalArgumentException("Un motif de rejet est obligatoire");
        }
        Signalement updated = tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParId(idSignalement, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
            StatutSignalement ancien = s.getStatut();
            s.rejeter();
            signalementDAO.mettreAJourStatutEtPriorite(s, conn);

            tn.civitrack.model.HistoriqueStatut h = new tn.civitrack.model.HistoriqueStatut();
            h.setIdSignalement(s.getId());
            h.setIdUtilisateur(admin.getId());
            h.setAncienStatut(ancien);
            h.setNouveauStatut(StatutSignalement.REJETE);
            h.setCommentaire(motif.trim());
            signalementDAO.enregistrerHistorique(h, conn);
            if (notificationDAO != null && s.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    s.getIdCitoyenLie(),
                    s.getId(),
                    null,
                    "Signalement rejeté",
                    "Votre signalement " + s.getReference() + " a été rejeté : " + motif.trim(),
                    TypeNotification.REJET,
                    conn
                );
            }
            return s;
        });
        if (notificationService != null) {
            notificationService.notifyReportStatusChanged(
                updated,
                TypeNotification.REJET,
                "Signalement rejeté — " + updated.getReference(),
                "Votre signalement " + updated.getReference() + " a été rejeté : " + motif.trim(),
                "Référence : " + updated.getReference() + " • Statut : Rejeté"
            );
        }
        return updated;
    }

    public Signalement marquerDoublonParAdmin(long idSignalement, long idOriginal, String commentaire, Utilisateur admin) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut marquer un doublon");
        }
        if (idSignalement == idOriginal) {
            throw new IllegalArgumentException("Un signalement ne peut pas être son propre doublon");
        }
        Signalement updated = tx.inTransaction(conn -> {
            Signalement s = signalementDAO.trouverParId(idSignalement, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement introuvable"));
            if (!s.peutEtreValide()) {
                throw new IllegalStateException("Seul un signalement EN_ATTENTE_VALIDATION peut être marqué DOUBLON");
            }
            signalementDAO.trouverParId(idOriginal, conn)
                .orElseThrow(() -> new IllegalArgumentException("Signalement original introuvable"));
            StatutSignalement ancien = s.getStatut();
            signalementDAO.marquerDoublon(idSignalement, idOriginal, conn);
            s.changerStatut(StatutSignalement.DOUBLON);
            s.setIdSignalementOriginal(idOriginal);

            tn.civitrack.model.HistoriqueStatut h = new tn.civitrack.model.HistoriqueStatut();
            h.setIdSignalement(s.getId());
            h.setIdUtilisateur(admin.getId());
            h.setAncienStatut(ancien);
            h.setNouveauStatut(StatutSignalement.DOUBLON);
            h.setCommentaire(commentaire != null && !commentaire.isBlank()
                ? commentaire.trim()
                : "Doublon du signalement #" + idOriginal);
            signalementDAO.enregistrerHistorique(h, conn);
            if (notificationDAO != null && s.getIdCitoyenLie() != null) {
                notificationDAO.creerAppNotification(
                    s.getIdCitoyenLie(),
                    s.getId(),
                    null,
                    "Signalement classé doublon",
                    "Votre signalement " + s.getReference() + " a été rattaché comme doublon du dossier #" + idOriginal + ".",
                    TypeNotification.CHANGEMENT_STATUT,
                    conn
                );
            }
            return s;
        });
        if (notificationService != null) {
            notificationService.notifyReportStatusChanged(
                updated,
                TypeNotification.CHANGEMENT_STATUT,
                "Signalement classé doublon — " + updated.getReference(),
                "Votre signalement " + updated.getReference() + " a été rattaché comme doublon du dossier #" + idOriginal + ".",
                "Référence : " + updated.getReference() + " • Statut : Doublon"
            );
        }
        return updated;
    }
}
