package tn.civitrack.dao;

import java.sql.CallableStatement;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import tn.civitrack.model.Administrateur;
import tn.civitrack.model.Agent;
import tn.civitrack.model.Citoyen;
import tn.civitrack.model.Utilisateur;

public class JdbcUtilisateurDAO implements UtilisateurDAO {
    @Override
    public Optional<Utilisateur> trouverParEmail(String email, Connection conn) throws SQLException {
        String sql = """
            SELECT u.id_utilisateur, u.nom, u.prenom, u.email, u.telephone, u.mot_de_passe, u.actif,
                   c.adresse, c.points, c.rayon_notification, c.notifications_in_app, c.notifications_email, c.notifications_sms,
                   e.matricule, e.fonction, e.date_recrutement, e.id_service, e.type_employe
            FROM utilisateur u
            LEFT JOIN citoyen c ON c.id_utilisateur = u.id_utilisateur
            LEFT JOIN employe e ON e.id_utilisateur = u.id_utilisateur
            WHERE u.email = ?
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, email);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapUser(rs)) : Optional.empty();
            }
        }
    }

    @Override
    public Optional<Utilisateur> trouverParId(long id, Connection conn) throws SQLException {
        String sql = """
            SELECT u.id_utilisateur, u.nom, u.prenom, u.email, u.telephone, u.mot_de_passe, u.actif,
                   c.adresse, c.points, c.rayon_notification, c.notifications_in_app, c.notifications_email, c.notifications_sms,
                   e.matricule, e.fonction, e.date_recrutement, e.id_service, e.type_employe
            FROM utilisateur u
            LEFT JOIN citoyen c ON c.id_utilisateur = u.id_utilisateur
            LEFT JOIN employe e ON e.id_utilisateur = u.id_utilisateur
            WHERE u.id_utilisateur = ?
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapUser(rs)) : Optional.empty();
            }
        }
    }

    private Utilisateur mapUser(ResultSet rs) throws SQLException {
        String typeEmp = rs.getString("type_employe");
        Utilisateur u;
        if ("ADMINISTRATEUR".equals(typeEmp)) {
            Administrateur adm = new Administrateur();
            adm.setMatricule(rs.getString("matricule"));
            adm.setFonction(rs.getString("fonction"));
            Date dr = rs.getDate("date_recrutement");
            if (dr != null) adm.setDateRecrutement(dr.toLocalDate());
            long idSrv = rs.getLong("id_service");
            adm.setIdService(rs.wasNull() ? null : idSrv);
            u = adm;
        } else if ("AGENT".equals(typeEmp)) {
            Agent agt = new Agent();
            agt.setMatricule(rs.getString("matricule"));
            agt.setFonction(rs.getString("fonction"));
            Date dr = rs.getDate("date_recrutement");
            if (dr != null) agt.setDateRecrutement(dr.toLocalDate());
            agt.setIdService(rs.getLong("id_service"));
            u = agt;
        } else {
            Citoyen cit = new Citoyen();
            cit.setAdresse(rs.getString("adresse"));
            cit.setPoints(rs.getInt("points"));
            cit.modifierPreferences(
                rs.getBoolean("notifications_in_app"),
                rs.getBoolean("notifications_email"),
                rs.getBoolean("notifications_sms"),
                rs.getDouble("rayon_notification")
            );
            u = cit;
        }
        u.setId(rs.getLong("id_utilisateur"));
        u.setNom(rs.getString("nom"));
        u.setPrenom(rs.getString("prenom"));
        u.setEmail(rs.getString("email"));
        u.setTelephone(rs.getString("telephone"));
        u.setMotDePasseHash(rs.getString("mot_de_passe"));
        u.setActif(rs.getBoolean("actif"));
        return u;
    }

    @Override
    public long creerCitoyen(Citoyen c, Connection conn) throws SQLException {
        String sqlU = "INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe) VALUES (?, ?, ?, ?, ?)";
        long id;
        try (PreparedStatement ps = conn.prepareStatement(sqlU, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, c.getNom());
            ps.setString(2, c.getPrenom());
            ps.setString(3, c.getEmail());
            ps.setString(4, c.getTelephone());
            ps.setString(5, c.getMotDePasseHash());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (!rs.next()) throw new SQLException("Echec création utilisateur");
                id = rs.getLong(1);
            }
        }
        String sqlC = "INSERT INTO citoyen (id_utilisateur, adresse, rayon_notification, notifications_in_app, notifications_email, notifications_sms) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sqlC)) {
            ps.setLong(1, id);
            ps.setString(2, c.getAdresse());
            ps.setDouble(3, c.getRayonNotification());
            ps.setBoolean(4, c.isNotificationsInApp());
            ps.setBoolean(5, c.isNotificationsEmail());
            ps.setBoolean(6, c.isNotificationsSMS());
            ps.executeUpdate();
        }
        c.setId(id);
        return id;
    }

    @Override
    public long creerEmployeViaProcedure(Agent agent, String motDePasseHash, Connection conn) throws SQLException {
        if (DatabaseConnection.isH2Connection(conn)) {
            return creerEmployeDirect(agent, motDePasseHash, conn);
        }
        String call = "{CALL creer_employe(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)}";
        try (CallableStatement cs = conn.prepareCall(call)) {
            cs.setString(1, agent.getNom());
            cs.setString(2, agent.getPrenom());
            cs.setString(3, agent.getEmail());
            cs.setString(4, agent.getTelephone());
            cs.setString(5, motDePasseHash);
            cs.setString(6, agent.getMatricule());
            cs.setString(7, agent.getFonction());
            cs.setDate(8, Date.valueOf(agent.getDateRecrutement()));
            if (agent.getIdService() == null) cs.setNull(9, Types.BIGINT);
            else cs.setLong(9, agent.getIdService());
            cs.setString(10, agent.getTypeEmploye().name());
            try (ResultSet rs = cs.executeQuery()) {
                if (rs.next()) {
                    long id = rs.getLong("id_utilisateur_cree");
                    agent.setId(id);
                    return id;
                }
            }
        }
        throw new SQLException("creer_employe n'a pas retourné d'identifiant");
    }

    private long creerEmployeDirect(Agent agent, String motDePasseHash, Connection conn) throws SQLException {
        String typeEmploye = agent.getTypeEmploye() != null ? agent.getTypeEmploye().name() : null;
        if (!"AGENT".equals(typeEmploye) && !"ADMINISTRATEUR".equals(typeEmploye)) {
            throw new IllegalArgumentException("Type Employe invalide");
        }
        if ("AGENT".equals(typeEmploye) && agent.getIdService() == null) {
            throw new IllegalArgumentException("Un Agent doit appartenir a un Service");
        }

        String sqlUser = "INSERT INTO utilisateur (nom, prenom, email, telephone, mot_de_passe) VALUES (?, ?, ?, ?, ?)";
        long id;
        try (PreparedStatement ps = conn.prepareStatement(sqlUser, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, agent.getNom());
            ps.setString(2, agent.getPrenom());
            ps.setString(3, agent.getEmail());
            ps.setString(4, agent.getTelephone());
            ps.setString(5, motDePasseHash);
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (!rs.next()) {
                    throw new SQLException("Echec création utilisateur");
                }
                id = rs.getLong(1);
            }
        }

        String sqlEmploye = "INSERT INTO employe (id_utilisateur, matricule, fonction, date_recrutement, id_service, type_employe) VALUES (?, ?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sqlEmploye)) {
            ps.setLong(1, id);
            ps.setString(2, agent.getMatricule());
            ps.setString(3, agent.getFonction());
            ps.setDate(4, Date.valueOf(agent.getDateRecrutement()));
            if (agent.getIdService() == null) ps.setNull(5, Types.BIGINT);
            else ps.setLong(5, agent.getIdService());
            ps.setString(6, typeEmploye);
            ps.executeUpdate();
        }

        String sqlSubtype = "AGENT".equals(typeEmploye)
            ? "INSERT INTO agent (id_employe) VALUES (?)"
            : "INSERT INTO administrateur (id_employe) VALUES (?)";
        try (PreparedStatement ps = conn.prepareStatement(sqlSubtype)) {
            ps.setLong(1, id);
            ps.executeUpdate();
        }

        agent.setId(id);
        return id;
    }

    @Override
    public List<Agent> listerAgents(Connection conn) throws SQLException {
        String sql = """
            SELECT u.id_utilisateur, u.nom, u.prenom, u.email, u.telephone, u.mot_de_passe, u.actif,
                   e.matricule, e.fonction, e.date_recrutement, e.id_service
            FROM utilisateur u
            JOIN employe e ON e.id_utilisateur = u.id_utilisateur
            JOIN agent a ON a.id_employe = e.id_utilisateur
            ORDER BY u.nom, u.prenom
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            List<Agent> list = new ArrayList<>();
            while (rs.next()) {
                Agent agt = new Agent();
                agt.setId(rs.getLong("id_utilisateur"));
                agt.setNom(rs.getString("nom"));
                agt.setPrenom(rs.getString("prenom"));
                agt.setEmail(rs.getString("email"));
                agt.setTelephone(rs.getString("telephone"));
                agt.setActif(rs.getBoolean("actif"));
                agt.setMatricule(rs.getString("matricule"));
                agt.setFonction(rs.getString("fonction"));
                Date dr = rs.getDate("date_recrutement");
                if (dr != null) agt.setDateRecrutement(dr.toLocalDate());
                agt.setIdService(rs.getLong("id_service"));
                list.add(agt);
            }
            return list;
        }
    }

    @Override
    public void mettreAJourProfil(Utilisateur u, Connection conn) throws SQLException {
        String sqlU = "UPDATE utilisateur SET nom = ?, prenom = ?, telephone = ? WHERE id_utilisateur = ?";
        try (PreparedStatement ps = conn.prepareStatement(sqlU)) {
            ps.setString(1, u.getNom());
            ps.setString(2, u.getPrenom());
            ps.setString(3, u.getTelephone());
            ps.setLong(4, u.getId());
            ps.executeUpdate();
        }
        if (u instanceof Citoyen c) {
            String sqlC = """
                UPDATE citoyen
                SET adresse = ?, rayon_notification = ?, notifications_in_app = ?,
                    notifications_email = ?, notifications_sms = ?
                WHERE id_utilisateur = ?
                """;
            try (PreparedStatement ps = conn.prepareStatement(sqlC)) {
                ps.setString(1, c.getAdresse());
                ps.setDouble(2, c.getRayonNotification());
                ps.setBoolean(3, c.isNotificationsInApp());
                ps.setBoolean(4, c.isNotificationsEmail());
                ps.setBoolean(5, c.isNotificationsSMS());
                ps.setLong(6, c.getId());
                ps.executeUpdate();
            }
        }
    }

    @Override
    public void mettreAJourMotDePasse(long idUtilisateur, String nouveauHash, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE utilisateur SET mot_de_passe = ? WHERE id_utilisateur = ?")) {
            ps.setString(1, nouveauHash);
            ps.setLong(2, idUtilisateur);
            ps.executeUpdate();
        }
    }

    @Override
    public void definirActif(long idUtilisateur, boolean actif, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE utilisateur SET actif = ? WHERE id_utilisateur = ?")) {
            ps.setBoolean(1, actif);
            ps.setLong(2, idUtilisateur);
            ps.executeUpdate();
        }
    }

    public Optional<Long> trouverAdminCentralId(Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT id_employe FROM administrateur LIMIT 1");
             ResultSet rs = ps.executeQuery()) {
            return rs.next() ? Optional.of(rs.getLong(1)) : Optional.empty();
        }
    }

    public List<Long> listerAgentIdsParService(long idService, Connection conn) throws SQLException {
        String sql = """
            SELECT u.id_utilisateur
            FROM utilisateur u
            JOIN employe e ON e.id_utilisateur = u.id_utilisateur
            JOIN agent a ON a.id_employe = e.id_utilisateur
            WHERE e.id_service = ? AND u.actif = TRUE
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idService);
            try (ResultSet rs = ps.executeQuery()) {
                List<Long> ids = new ArrayList<>();
                while (rs.next()) ids.add(rs.getLong(1));
                return ids;
            }
        }
    }
}
