package tn.civitrack.service;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import tn.civitrack.dao.TransactionManager;
import tn.civitrack.dao.UtilisateurDAO;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.Utilisateur;

public class AuthService {
    public record SessionInfo(long userId, String role, Instant expiresAt) {}
    public record AuthResult(String token, Utilisateur utilisateur) {}

    private final UtilisateurDAO utilisateurDAO;
    private final TransactionManager tx;
    private final Map<String, SessionInfo> sessions = new ConcurrentHashMap<>();

    public AuthService(UtilisateurDAO utilisateurDAO, TransactionManager tx) {
        this.utilisateurDAO = utilisateurDAO;
        this.tx = tx;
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
        Citoyen citoyen = new Citoyen();
        citoyen.setNom(nom.trim());
        citoyen.setPrenom(prenom.trim());
        citoyen.setEmail(email.trim().toLowerCase());
        citoyen.setTelephone(telephone);
        citoyen.setAdresse(adresse);
        citoyen.setMotDePasseHash(SecurityUtil.hashPassword(password));

        return tx.inTransaction(conn -> {
            if (utilisateurDAO.trouverParEmail(citoyen.getEmail(), conn).isPresent()) {
                throw new IllegalStateException("Un compte existe déjà avec cet email");
            }
            utilisateurDAO.creerCitoyen(citoyen, conn);
            String token = UUID.randomUUID().toString() + "-" + UUID.randomUUID();
            sessions.put(token, new SessionInfo(citoyen.getId(), citoyen.getRole(), Instant.now().plusSeconds(8 * 3600)));
            return new AuthResult(token, citoyen);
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
