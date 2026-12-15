package tn.civitrack.service;

import java.sql.SQLException;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import tn.civitrack.config.BrevoSmtpConfig;
import tn.civitrack.dao.NotificationDAO;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.dao.UtilisateurDAO;
import tn.civitrack.model.Affectation;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.Notification;
import tn.civitrack.model.Service;
import tn.civitrack.model.Signalement;
import tn.civitrack.model.Utilisateur;
import tn.civitrack.model.enums.CanalNotification;
import tn.civitrack.model.enums.StatutEnvoi;
import tn.civitrack.model.enums.TypeNotification;

/**
 * Centralized notification coordinator preserving in-app notifications independently
 * from post-commit transactional email delivery via Brevo SMTP.
 */
public class NotificationService {
    private static final System.Logger LOG = System.getLogger(NotificationService.class.getName());
    private static final int MAX_DEDUPE_ENTRIES = 10_000;

    private final NotificationDAO notificationDAO;
    private final UtilisateurDAO utilisateurDAO;
    private final TransactionManager tx;
    private final MailSender mailSender;
    private final Set<String> dispatchedKeys = Collections.synchronizedSet(
        Collections.newSetFromMap(new LinkedHashMap<>() {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, Boolean> eldest) {
                return size() > MAX_DEDUPE_ENTRIES;
            }
        })
    );

    public NotificationService(
        NotificationDAO notificationDAO,
        UtilisateurDAO utilisateurDAO,
        TransactionManager tx
    ) {
        this(notificationDAO, utilisateurDAO, tx, new BrevoSmtpMailSender(BrevoSmtpConfig.fromEnv()));
    }

    public NotificationService(
        NotificationDAO notificationDAO,
        UtilisateurDAO utilisateurDAO,
        TransactionManager tx,
        MailSender mailSender
    ) {
        this.notificationDAO = notificationDAO;
        this.utilisateurDAO = utilisateurDAO;
        this.tx = tx;
        this.mailSender = mailSender != null ? mailSender : new BrevoSmtpMailSender(BrevoSmtpConfig.fromEnv());
    }

    public EmailDeliveryResult notifyAccountRegistration(Utilisateur user, Boolean explicitEmailOptIn) {
        if (user == null) {
            return EmailDeliveryResult.skipped("NO_USER", "Utilisateur absent");
        }
        if (Boolean.FALSE.equals(explicitEmailOptIn)) {
            return EmailDeliveryResult.skipped("USER_PREF_DISABLED", "Notifications e-mail désactivées");
        }
        String dedupeKey = "REGISTER:" + user.getId() + ":" + safeLower(user.getEmail());
        if (!acquireDedupeKey(dedupeKey)) {
            return EmailDeliveryResult.skipped("DUPLICATE", "Notification d'inscription déjà traitée");
        }
        if (!BrevoSmtpConfig.isValidEmailAddress(user.getEmail())) {
            return EmailDeliveryResult.skipped("INVALID_EMAIL", "Adresse e-mail utilisateur invalide");
        }

        String fullName = formatUserName(user);
        String subject = "Bienvenue sur CiviTrack — Compte citoyen créé";
        String textBody = "Bonjour " + fullName + ",\n\n"
            + "Votre compte citoyen CiviTrack a bien été créé.\n"
            + "Vous pouvez désormais déposer des signalements, suivre leur avancement et gérer vos préférences de notification depuis votre profil.\n\n"
            + "L'équipe CiviTrack";
        String htmlBody = buildHtmlEmail(
            "Bienvenue sur CiviTrack",
            fullName,
            "Votre compte citoyen CiviTrack a bien été créé.",
            "Vous pouvez désormais déposer des signalements urbains, suivre l'évolution des interventions et ajuster vos préférences d'alerte à tout moment dans votre profil.",
            null
        );

        EmailDeliveryResult result = sendSafely(new EmailMessage(user.getEmail(), fullName, subject, textBody, htmlBody));
        logDeliveryOutcome("ACCOUNT_REGISTRATION", user.getId(), user.getEmail(), result);
        return result;
    }

    public EmailDeliveryResult notifyReportCreated(Signalement sig, Utilisateur creator, boolean newlyCreated) {
        if (!newlyCreated || sig == null || sig.isCreeAnonymement()) {
            return EmailDeliveryResult.skipped("NOT_ELIGIBLE", "Signalement anonyme ou déjà traité");
        }
        Utilisateur target = resolveRecipient(creator, sig.getIdCitoyenLie());
        if (target == null) {
            return EmailDeliveryResult.skipped("NO_RECIPIENT", "Destinataire introuvable");
        }
        String subject = "Confirmation de signalement — " + sig.getReference();
        String summary = "Votre signalement \"" + safe(sig.getTitre()) + "\" a bien été enregistré et transmis pour validation.";
        String dedupeKey = "REPORT_CREATED:" + sig.getIdOperation() + ":" + target.getId();
        return dispatchNotificationEmail(
            target,
            sig.getId(),
            null,
            TypeNotification.CHANGEMENT_STATUT,
            subject,
            summary,
            "Référence : " + sig.getReference() + " • Statut : En attente de validation",
            dedupeKey
        );
    }

    public EmailDeliveryResult notifyReportStatusChanged(
        Signalement sig,
        TypeNotification type,
        String subject,
        String summary,
        String details
    ) {
        if (sig == null || sig.getIdCitoyenLie() == null) {
            return EmailDeliveryResult.skipped("NO_CITIZEN", "Aucun citoyen lié au signalement");
        }
        Utilisateur target = resolveRecipient(null, sig.getIdCitoyenLie());
        if (target == null) {
            return EmailDeliveryResult.skipped("NO_RECIPIENT", "Destinataire introuvable");
        }
        String dedupeKey = "REPORT_STATUS:" + sig.getId() + ":" + sig.getStatut().name() + ":" + type.name() + ":" + safe(sig.getDateModification());
        return dispatchNotificationEmail(
            target,
            sig.getId(),
            null,
            type,
            subject,
            summary,
            details,
            dedupeKey
        );
    }

    public void notifyReportAssigned(Signalement sig, Service service, Affectation affectation, List<Long> agentIds) {
        if (sig == null || affectation == null) return;
        String serviceName = service != null ? safe(service.getNom()) : "service compétent";

        if (sig.getIdCitoyenLie() != null) {
            Utilisateur citizen = resolveRecipient(null, sig.getIdCitoyenLie());
            if (citizen != null) {
                dispatchNotificationEmail(
                    citizen,
                    sig.getId(),
                    null,
                    TypeNotification.AFFECTATION,
                    "Signalement affecté — " + sig.getReference(),
                    "Votre signalement " + sig.getReference() + " a été affecté au service " + serviceName + ".",
                    "Référence : " + sig.getReference() + " • Service : " + serviceName,
                    "AFFECT_CITIZEN:" + affectation.getId() + ":" + citizen.getId()
                );
            }
        }

        if (agentIds != null) {
            for (Long agentId : agentIds) {
                if (agentId == null) continue;
                Utilisateur agent = resolveRecipient(null, agentId);
                if (agent != null) {
                    dispatchNotificationEmail(
                        agent,
                        sig.getId(),
                        null,
                        TypeNotification.AFFECTATION,
                        "Nouveau dossier affecté — " + sig.getReference(),
                        "Le signalement " + sig.getReference() + " (" + safe(sig.getTitre()) + ") a été affecté à votre service.",
                        "Adresse : " + safe(sig.getAdresse()),
                        "AFFECT_AGENT:" + affectation.getId() + ":" + agent.getId()
                    );
                }
            }
        }
    }

    public void notifyInterventionUpdated(
        Signalement sig,
        Intervention intervention,
        TypeNotification type,
        String subject,
        String summary,
        boolean alsoNotifyAdmin
    ) {
        if (sig == null || intervention == null) return;

        String timeMarker = switch (intervention.getStatut()) {
            case PLANIFIEE, REPORTEE -> String.valueOf(intervention.getDateProgrammation());
            case EN_COURS -> String.valueOf(intervention.getDateDebut());
            case TERMINEE -> String.valueOf(intervention.getDateFin());
            case ANNULEE -> String.valueOf(intervention.getDateAnnulation());
        };

        if (sig.getIdCitoyenLie() != null) {
            Utilisateur citizen = resolveRecipient(null, sig.getIdCitoyenLie());
            if (citizen != null) {
                dispatchNotificationEmail(
                    citizen,
                    sig.getId(),
                    intervention.getId(),
                    type,
                    subject,
                    summary,
                    "Signalement : " + sig.getReference() + " • Équipe : " + safe(intervention.getNomEquipe()),
                    "INTERV:" + intervention.getId() + ":" + intervention.getStatut().name() + ":" + timeMarker + ":" + citizen.getId()
                );
            }
        }

        if (alsoNotifyAdmin) {
            findAdminCentralId().ifPresent(adminId -> {
                Utilisateur admin = resolveRecipient(null, adminId);
                if (admin != null) {
                    dispatchNotificationEmail(
                        admin,
                        sig.getId(),
                        intervention.getId(),
                        TypeNotification.CHANGEMENT_STATUT,
                        "Intervention terminée — " + sig.getReference(),
                        "Une intervention a été marquée terminée sur " + sig.getReference() + " et attend la décision de résolution.",
                        "Signalement : " + sig.getReference() + " • Équipe : " + safe(intervention.getNomEquipe()),
                        "INTERV_ADMIN:" + intervention.getId() + ":" + intervention.getStatut().name() + ":" + admin.getId()
                    );
                }
            });
        }
    }

    public EmailDeliveryResult notifyContestationDecision(Contestation contestation, Signalement sig, boolean accepted) {
        if (contestation == null || sig == null) {
            return EmailDeliveryResult.skipped("INVALID_DATA", "Données de contestation incomplètes");
        }
        Utilisateur citizen = resolveRecipient(null, contestation.getIdCitoyen());
        if (citizen == null) {
            return EmailDeliveryResult.skipped("NO_RECIPIENT", "Citoyen introuvable");
        }
        String subject = accepted
            ? "Contestation acceptée — " + sig.getReference()
            : "Contestation rejetée — " + sig.getReference();
        String summary = (accepted
            ? "Votre contestation sur le signalement " + sig.getReference() + " a été acceptée et le dossier est réouvert."
            : "Votre contestation sur le signalement " + sig.getReference() + " n'a pas été retenue.")
            + (contestation.getDecisionAdmin() != null && !contestation.getDecisionAdmin().isBlank()
                ? " Décision : " + contestation.getDecisionAdmin()
                : "");
        String dedupeKey = "CONTESTATION:" + contestation.getId() + ":" + contestation.getStatutContestation().name() + ":" + citizen.getId();
        return dispatchNotificationEmail(
            citizen,
            sig.getId(),
            null,
            TypeNotification.CONTESTATION,
            subject,
            summary,
            "Référence : " + sig.getReference(),
            dedupeKey
        );
    }

    public EmailDeliveryResult dispatchNotificationEmail(
        Utilisateur recipient,
        Long idSignalement,
        Long idIntervention,
        TypeNotification type,
        String subject,
        String summary,
        String metaLine,
        String dedupeKey
    ) {
        if (recipient == null) {
            return EmailDeliveryResult.skipped("NO_RECIPIENT", "Destinataire absent");
        }
        if (!recipient.accepteCanal(CanalNotification.EMAIL)) {
            return EmailDeliveryResult.skipped("USER_PREF_DISABLED", "Préférence e-mail désactivée par l'utilisateur");
        }
        if (!BrevoSmtpConfig.isValidEmailAddress(recipient.getEmail())) {
            return EmailDeliveryResult.skipped("INVALID_EMAIL", "Adresse e-mail destinataire invalide");
        }
        if (dedupeKey != null && !dedupeKey.isBlank() && !acquireDedupeKey(dedupeKey)) {
            return EmailDeliveryResult.skipped("DUPLICATE", "Notification e-mail déjà traitée pour cette opération");
        }

        String fullName = formatUserName(recipient);
        String textBody = "Bonjour " + fullName + ",\n\n"
            + summary + "\n"
            + (metaLine != null && !metaLine.isBlank() ? "\n" + metaLine + "\n" : "")
            + "\nCordialement,\nCiviTrack";
        String htmlBody = buildHtmlEmail(subject, fullName, summary, null, metaLine);

        EmailDeliveryResult result = sendSafely(new EmailMessage(recipient.getEmail(), fullName, subject, textBody, htmlBody));
        logDeliveryOutcome(type != null ? type.name() : "NOTIFICATION", recipient.getId(), recipient.getEmail(), result);

        if (result.status() != EmailDeliveryResult.Status.SKIPPED || "SMTP_NOT_CONFIGURED".equals(result.errorCode())) {
            StatutEnvoi statutEnvoi = result.isSent() ? StatutEnvoi.ENVOYEE : StatutEnvoi.ECHEC;
            recordEmailNotificationStatus(recipient.getId(), idSignalement, idIntervention, type, subject, summary, statutEnvoi);
        }
        return result;
    }

    private EmailDeliveryResult sendSafely(EmailMessage message) {
        try {
            EmailDeliveryResult res = mailSender.send(message);
            return res != null ? res : EmailDeliveryResult.failed("NULL_RESULT", "Résultat d'envoi absent");
        } catch (Exception ex) {
            return EmailDeliveryResult.failed("SEND_EXCEPTION", ex.getClass().getSimpleName());
        }
    }

    private boolean acquireDedupeKey(String key) {
        if (key == null || key.isBlank()) return true;
        return dispatchedKeys.add(key);
    }

    private Utilisateur resolveRecipient(Utilisateur candidate, Long userId) {
        if (candidate != null) return candidate;
        if (userId == null || utilisateurDAO == null || tx == null) return null;
        try {
            return tx.inTransaction(conn -> utilisateurDAO.trouverParId(userId, conn)).orElse(null);
        } catch (SQLException ex) {
            LOG.log(System.Logger.Level.WARNING, "Impossible de charger le destinataire #{0}", userId);
            return null;
        }
    }

    private Optional<Long> findAdminCentralId() {
        if (utilisateurDAO == null || tx == null) return Optional.empty();
        try {
            return tx.inTransaction(utilisateurDAO::trouverAdminCentralId);
        } catch (SQLException ex) {
            return Optional.empty();
        }
    }

    private void recordEmailNotificationStatus(
        long idUtilisateur,
        Long idSignalement,
        Long idIntervention,
        TypeNotification type,
        String titre,
        String contenu,
        StatutEnvoi statutEnvoi
    ) {
        if (notificationDAO == null || tx == null || type == null) return;
        try {
            tx.inTransaction(conn -> {
                Notification n = new Notification();
                n.setIdUtilisateur(idUtilisateur);
                n.setIdSignalement(idSignalement);
                n.setIdIntervention(idIntervention);
                n.setTitre(truncate(titre, 200));
                n.setContenu(truncate(contenu, 2000));
                n.setType(type);
                n.setCanal(CanalNotification.EMAIL);
                n.setStatutEnvoi(statutEnvoi);
                notificationDAO.creer(n, conn);
                return null;
            });
        } catch (SQLException ex) {
            LOG.log(System.Logger.Level.WARNING, "Impossible de journaliser la notification EMAIL ({0})", ex.getClass().getSimpleName());
        }
    }

    private void logDeliveryOutcome(String eventType, long userId, String email, EmailDeliveryResult result) {
        String masked = BrevoSmtpMailSender.maskEmail(email);
        if (result.isSent()) {
            LOG.log(System.Logger.Level.INFO, "Notification e-mail {0} -> user={1} ({2}) : ENVOYEE", eventType, userId, masked);
        } else if (result.status() == EmailDeliveryResult.Status.SKIPPED) {
            LOG.log(System.Logger.Level.DEBUG, "Notification e-mail {0} -> user={1} ({2}) ignorée ({3})", eventType, userId, masked, result.errorCode());
        } else {
            LOG.log(System.Logger.Level.WARNING, "Notification e-mail {0} -> user={1} ({2}) : ECHEC ({3})", eventType, userId, masked, result.errorCode());
        }
    }

    private static String buildHtmlEmail(String heading, String fullName, String lead, String body, String metaLine) {
        StringBuilder sb = new StringBuilder();
        sb.append("<!doctype html><html lang=\"fr\"><body style=\"font-family:Arial,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;\">");
        sb.append("<div style=\"max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:24px;\">");
        sb.append("<h2 style=\"margin:0 0 12px 0;color:#0f172a;font-size:18px;\">").append(escapeHtml(heading)).append("</h2>");
        sb.append("<p style=\"margin:0 0 12px 0;\">Bonjour ").append(escapeHtml(fullName)).append(",</p>");
        sb.append("<p style=\"margin:0 0 12px 0;line-height:1.5;\">").append(escapeHtml(lead)).append("</p>");
        if (body != null && !body.isBlank()) {
            sb.append("<p style=\"margin:0 0 12px 0;line-height:1.5;color:#334155;\">").append(escapeHtml(body)).append("</p>");
        }
        if (metaLine != null && !metaLine.isBlank()) {
            sb.append("<div style=\"margin-top:16px;padding:10px 12px;background:#f1f5f9;border-radius:6px;font-size:13px;color:#334155;\">")
              .append(escapeHtml(metaLine)).append("</div>");
        }
        sb.append("<p style=\"margin:20px 0 0 0;font-size:12px;color:#64748b;\">Plateforme CiviTrack — Signalement Urbain & Interventions</p>");
        sb.append("</div></body></html>");
        return sb.toString();
    }

    private static String formatUserName(Utilisateur u) {
        String p = u.getPrenom() != null ? u.getPrenom().trim() : "";
        String n = u.getNom() != null ? u.getNom().trim() : "";
        String combined = (p + " " + n).trim();
        return combined.isEmpty() ? "Utilisateur" : combined;
    }

    private static String escapeHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;")
            .replace("'", "&#39;");
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String safe(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private static String safeLower(String s) {
        return s == null ? "" : s.trim().toLowerCase();
    }
}
