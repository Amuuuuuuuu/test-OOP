package tn.civitrack.service;

import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.dao.UtilisateurDAO;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.Utilisateur;

public class AuthService {
    public record SessionInfo(long userId, String role, Instant expiresAt) {}
    public record AuthResult(String token, Utilisateur utilisateur) {}

    private final UtilisateurDAO utilisateurDAO;
    private final TransactionManager tx;
    private final NotificationService notificationService;
    private final Map<String, SessionInfo> sessions = new ConcurrentHashMap<>();

    public AuthService(UtilisateurDAO utilisateurDAO, TransactionManager tx) {
        this(utilisateurDAO, tx, null);
    }

    public AuthService(UtilisateurDAO utilisateurDAO, TransactionManager tx, NotificationService notificationService) {
        this.utilisateurDAO = utilisateurDAO;
        this.tx = tx;
        this.notificationService = notificationService;
    }

    public AuthResult login(String email, String password) throws SQLException {
        if (email == null || password == null) {
            throw new IllegalArgumentException("Email et mot de passe requis");
        }
        return tx.inTransaction(conn -> {
            Utilisateur u = utilisateurDAO.trouverParEmail(email.trim().toLowerCase(), conn)
                .orElseThrow(() -> new SecurityException("Identifiants invalides"));
            if (!u.isActif() || !SecurityUtil.verifyPassword(password, u.getMotDePasseHash())) {
                throw new SecurityException("Identifiants invalides");
            }
            String token = UUID.randomUUID().toString() + "-" + UUID.randomUUID();
            sessions.put(token, new SessionInfo(u.getId(), u.getRole(), Instant.now().plusSeconds(8 * 3600)));
            return new AuthResult(token, u);
        });
    }

    public AuthResult registerCitoyen(String nom, String prenom, String email, String telephone, String adresse, String password) throws SQLException {
        return registerCitoyen(nom, prenom, email, telephone, adresse, password, null);
    }

    public AuthResult registerCitoyen(
        String nom,
        String prenom,
        String email,
        String telephone,
        String adresse,
        String password,
        Boolean notificationsEmail
    ) throws SQLException {
        Citoyen citoyen = new Citoyen();
        citoyen.setNom(nom.trim());
        citoyen.setPrenom(prenom.trim());
        citoyen.setEmail(email.trim().toLowerCase());
        citoyen.setTelephone(telephone);
        citoyen.setAdresse(adresse);
        citoyen.setMotDePasseHash(SecurityUtil.hashPassword(password));
        if (notificationsEmail != null) {
            citoyen.setNotificationsEmail(notificationsEmail);
        }

        AuthResult result = tx.inTransaction(conn -> {
            if (utilisateurDAO.trouverParEmail(citoyen.getEmail(), conn).isPresent()) {
                throw new IllegalStateException("Un compte existe déjà avec cet email");
            }
            utilisateurDAO.creerCitoyen(citoyen, conn);
            String token = UUID.randomUUID().toString() + "-" + UUID.randomUUID();
            sessions.put(token, new SessionInfo(citoyen.getId(), citoyen.getRole(), Instant.now().plusSeconds(8 * 3600)));
            return new AuthResult(token, citoyen);
        });

        if (notificationService != null) {
            notificationService.notifyAccountRegistration(result.utilisateur(), notificationsEmail);
        }
        return result;
    }

    public Utilisateur updateProfile(
        Utilisateur user,
        String nom,
        String prenom,
        String telephone,
        String adresse,
        Boolean notificationsInApp,
        Boolean notificationsEmail,
        Boolean notificationsSms,
        Double rayonNotification
    ) throws SQLException {
        if (user == null) throw new SecurityException("Authentification requise");
        return tx.inTransaction(conn -> {
            Utilisateur u = utilisateurDAO.trouverParId(user.getId(), conn)
                .orElseThrow(() -> new IllegalArgumentException("Utilisateur introuvable"));
            u.modifierProfil(nom, prenom, telephone);
            if (u instanceof Citoyen c) {
                if (adresse != null) c.setAdresse(adresse.trim());
                boolean inApp = notificationsInApp != null ? notificationsInApp : c.isNotificationsInApp();
                boolean mail = notificationsEmail != null ? notificationsEmail : c.isNotificationsEmail();
                boolean sms = notificationsSms != null ? notificationsSms : c.isNotificationsSMS();
                double rayon = rayonNotification != null ? rayonNotification : c.getRayonNotification();
                c.modifierPreferences(inApp, mail, sms, rayon);
            }
            utilisateurDAO.mettreAJourProfil(u, conn);
            return u;
        });
    }

    public void changePassword(Utilisateur user, String currentPassword, String newPassword) throws SQLException {
        if (user == null) throw new SecurityException("Authentification requise");
        if (currentPassword == null || newPassword == null) {
            throw new IllegalArgumentException("Mot de passe actuel et nouveau mot de passe requis");
        }
        tx.inTransaction(conn -> {
            Utilisateur u = utilisateurDAO.trouverParId(user.getId(), conn)
                .orElseThrow(() -> new IllegalArgumentException("Utilisateur introuvable"));
            if (!SecurityUtil.verifyPassword(currentPassword, u.getMotDePasseHash())) {
                throw new SecurityException("Mot de passe actuel incorrect");
            }
            String newHash = SecurityUtil.hashPassword(newPassword);
            u.changerMotDePasse(newHash);
            utilisateurDAO.mettreAJourMotDePasse(u.getId(), newHash, conn);
            return null;
        });
    }

    public Agent createAgentByAdmin(
        Utilisateur admin,
        String nom,
        String prenom,
        String email,
        String telephone,
        String matricule,
        String fonction,
        long idService,
        String rawPassword
    ) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut créer un agent");
        }
        if (nom == null || nom.isBlank() || prenom == null || prenom.isBlank() || email == null || email.isBlank()) {
            throw new IllegalArgumentException("Nom, prénom et email obligatoires");
        }
        Agent agent = new Agent();
        agent.setNom(nom.trim());
        agent.setPrenom(prenom.trim());
        agent.setEmail(email.trim().toLowerCase());
        agent.setTelephone(telephone != null ? telephone.trim() : null);
        agent.setMatricule((matricule != null && !matricule.isBlank()) ? matricule.trim() : "AGT-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        agent.setFonction((fonction != null && !fonction.isBlank()) ? fonction.trim() : "Agent de terrain");
        agent.setDateRecrutement(LocalDate.now());
        agent.setIdService(idService);
        String hash = SecurityUtil.hashPassword((rawPassword != null && !rawPassword.isBlank()) ? rawPassword : UUID.randomUUID().toString());
        return tx.inTransaction(conn -> {
            if (utilisateurDAO.trouverParEmail(agent.getEmail(), conn).isPresent()) {
                throw new IllegalStateException("Un compte existe déjà avec cet email");
            }
            utilisateurDAO.creerEmployeViaProcedure(agent, hash, conn);
            return agent;
        });
    }

    public void setUserActiveByAdmin(Utilisateur admin, long idUtilisateur, boolean actif) throws SQLException {
        if (admin == null || !"ADMINISTRATEUR".equals(admin.getRole())) {
            throw new SecurityException("Seul l'Administrateur central peut modifier le statut d'un agent");
        }
        if (admin.getId() == idUtilisateur && !actif) {
            throw new IllegalStateException("Impossible de désactiver votre propre compte administrateur");
        }
        tx.inTransaction(conn -> {
            Utilisateur target = utilisateurDAO.trouverParId(idUtilisateur, conn)
                .orElseThrow(() -> new IllegalArgumentException("Utilisateur introuvable"));
            if (!(target instanceof Agent)) {
                throw new IllegalArgumentException("Seul un compte agent peut être activé ou désactivé ici");
            }
            utilisateurDAO.definirActif(idUtilisateur, actif, conn);
            return null;
        });
    }

    public Optional<Utilisateur> resolveSession(String token) throws SQLException {
        if (token == null || token.isBlank()) return Optional.empty();
        SessionInfo info = sessions.get(token);
        if (info == null || info.expiresAt().isBefore(Instant.now())) {
            sessions.remove(token);
            return Optional.empty();
        }
        return tx.inTransaction(conn -> utilisateurDAO.trouverParId(info.userId(), conn));
    }

    public void logout(String token) {
        if (token != null) sessions.remove(token);
    }

    public SessionInfo getSessionInfo(String token) {
        return sessions.get(token);
    }

    public void registerTestSession(String token, Utilisateur user) {
        sessions.put(token, new SessionInfo(user.getId(), user.getRole(), Instant.now().plusSeconds(3600)));
    }
}
