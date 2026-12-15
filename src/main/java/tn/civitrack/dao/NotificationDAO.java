package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import tn.civitrack.model.Notification;
import tn.civitrack.model.enums.CanalNotification;
import tn.civitrack.model.enums.StatutEnvoi;
import tn.civitrack.model.enums.TypeNotification;

public class NotificationDAO {
    public long creer(Notification n, Connection conn) throws SQLException {
        String sql = "INSERT INTO notification (id_utilisateur, id_signalement, id_intervention, titre, contenu, type_notification, canal, statut_envoi, date_envoi) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, n.getIdUtilisateur());
            if (n.getIdSignalement() == null) ps.setNull(2, Types.BIGINT);
            else ps.setLong(2, n.getIdSignalement());
            if (n.getIdIntervention() == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, n.getIdIntervention());
            ps.setString(4, n.getTitre());
            ps.setString(5, n.getContenu());
            ps.setString(6, n.getType().name());
            ps.setString(7, n.getCanal().name());
            ps.setString(8, n.getStatutEnvoi().name());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    n.setId(rs.getLong(1));
                    return n.getId();
                }
            }
        }
        throw new SQLException("Echec création notification");
    }

    public void creerAppNotification(
        long idUtilisateur, Long idSignalement, Long idIntervention,
        String titre, String contenu, TypeNotification type, Connection conn
    ) throws SQLException {
        Notification n = new Notification();
        n.setIdUtilisateur(idUtilisateur);
        n.setIdSignalement(idSignalement);
        n.setIdIntervention(idIntervention);
        n.setTitre(titre);
        n.setContenu(contenu);
        n.setType(type);
        n.setCanal(CanalNotification.APPLICATION);
        n.setStatutEnvoi(StatutEnvoi.ENVOYEE);
        creer(n, conn);
    }

    public List<Notification> listerPourUtilisateur(long idUtilisateur, Connection conn) throws SQLException {
        return listerParCanal(idUtilisateur, CanalNotification.APPLICATION, conn);
    }

    public List<Notification> listerParCanal(long idUtilisateur, CanalNotification canal, Connection conn) throws SQLException {
        String sql = "SELECT id_notification, id_utilisateur, id_signalement, id_intervention, titre, contenu, date_creation, date_lecture, type_notification, canal, statut_envoi FROM notification WHERE id_utilisateur = ? AND canal = ? ORDER BY date_creation DESC";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idUtilisateur);
            ps.setString(2, canal.name());
            try (ResultSet rs = ps.executeQuery()) {
                List<Notification> list = new ArrayList<>();
                while (rs.next()) {
                    Notification n = new Notification();
                    n.setId(rs.getLong("id_notification"));
                    n.setIdUtilisateur(rs.getLong("id_utilisateur"));
                    long idSig = rs.getLong("id_signalement");
                    n.setIdSignalement(rs.wasNull() ? null : idSig);
                    long idInt = rs.getLong("id_intervention");
                    n.setIdIntervention(rs.wasNull() ? null : idInt);
                    n.setTitre(rs.getString("titre"));
                    n.setContenu(rs.getString("contenu"));
                    n.setDateCreation(rs.getTimestamp("date_creation").toLocalDateTime());
                    if (rs.getTimestamp("date_lecture") != null) {
                        n.setDateLecture(rs.getTimestamp("date_lecture").toLocalDateTime());
                    }
                    n.setType(TypeNotification.valueOf(rs.getString("type_notification")));
                    n.setCanal(CanalNotification.valueOf(rs.getString("canal")));
                    n.setStatutEnvoi(StatutEnvoi.valueOf(rs.getString("statut_envoi")));
                    list.add(n);
                }
                return list;
            }
        }
    }

    public void marquerLue(long idNotification, long idUtilisateur, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE notification SET date_lecture = CURRENT_TIMESTAMP WHERE id_notification = ? AND id_utilisateur = ?")) {
            ps.setLong(1, idNotification);
            ps.setLong(2, idUtilisateur);
            ps.executeUpdate();
        }
    }

    public int marquerToutesLues(long idUtilisateur, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE notification SET date_lecture = CURRENT_TIMESTAMP WHERE id_utilisateur = ? AND canal = 'APPLICATION' AND date_lecture IS NULL")) {
            ps.setLong(1, idUtilisateur);
            return ps.executeUpdate();
        }
    }
}
