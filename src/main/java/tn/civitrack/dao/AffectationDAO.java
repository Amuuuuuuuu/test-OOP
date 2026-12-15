package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.Optional;
import tn.civitrack.model.Affectation;

public class AffectationDAO {
    public Optional<Affectation> trouverActiveParSignalement(long idSignalement, Connection conn) throws SQLException {
        String sql = "SELECT id_affectation, id_signalement, id_service, id_administrateur, date_affectation, date_fin, commentaire FROM affectation WHERE id_signalement = ? AND date_fin IS NULL";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return Optional.empty();
                Affectation a = new Affectation();
                a.setId(rs.getLong("id_affectation"));
                a.setIdSignalement(rs.getLong("id_signalement"));
                a.setIdService(rs.getLong("id_service"));
                a.setIdAdministrateur(rs.getLong("id_administrateur"));
                a.setDateAffectation(rs.getTimestamp("date_affectation").toLocalDateTime());
                a.modifierCommentaire(rs.getString("commentaire"));
                return Optional.of(a);
            }
        }
    }

    public void cloturer(long idAffectation, Timestamp dateFin, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("UPDATE affectation SET date_fin = ? WHERE id_affectation = ? AND date_fin IS NULL")) {
            ps.setTimestamp(1, dateFin);
            ps.setLong(2, idAffectation);
            ps.executeUpdate();
        }
    }

    public long creer(Affectation a, Connection conn) throws SQLException {
        String sql = "INSERT INTO affectation (id_signalement, id_service, id_administrateur, commentaire) VALUES (?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, a.getIdSignalement());
            ps.setLong(2, a.getIdService());
            ps.setLong(3, a.getIdAdministrateur());
            ps.setString(4, a.getCommentaire());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    a.setId(rs.getLong(1));
                    return a.getId();
                }
            }
        }
        throw new SQLException("Echec création affectation");
    }
}
