package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;
import tn.civitrack.model.Contestation;
import tn.civitrack.model.enums.StatutContestation;

public class ContestationDAO {
    public long creer(Contestation c, Connection conn) throws SQLException {
        String sql = "INSERT INTO contestation (id_signalement, id_citoyen, motif) VALUES (?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, c.getIdSignalement());
            ps.setLong(2, c.getIdCitoyen());
            ps.setString(3, c.getMotif());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    c.setId(rs.getLong(1));
                    return c.getId();
                }
            }
        }
        throw new SQLException("Echec création contestation");
    }

    public void enregistrerDecision(Contestation c, Connection conn) throws SQLException {
        String sql = "UPDATE contestation SET statut_contestation = ?, decision_admin = ?, id_administrateur_decision = ?, date_decision = ? WHERE id_contestation = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, c.getStatutContestation().name());
            ps.setString(2, c.getDecisionAdmin());
            ps.setLong(3, c.getIdAdministrateurDecision());
            ps.setTimestamp(4, Timestamp.valueOf(c.getDateDecision()));
            ps.setLong(5, c.getId());
            ps.executeUpdate();
        }
    }

    public List<Contestation> listerToutes(Connection conn) throws SQLException {
        String sql = "SELECT id_contestation, id_signalement, id_citoyen, motif, date_creation, statut_contestation, decision_admin, id_administrateur_decision, date_decision FROM contestation ORDER BY date_creation DESC";
        try (PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            List<Contestation> list = new ArrayList<>();
            while (rs.next()) {
                list.add(mapRow(rs));
            }
            return list;
        }
    }

    public java.util.Optional<Contestation> trouverParId(long idContestation, Connection conn) throws SQLException {
        String sql = "SELECT id_contestation, id_signalement, id_citoyen, motif, date_creation, statut_contestation, decision_admin, id_administrateur_decision, date_decision FROM contestation WHERE id_contestation = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idContestation);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? java.util.Optional.of(mapRow(rs)) : java.util.Optional.empty();
            }
        }
    }

    private Contestation mapRow(ResultSet rs) throws SQLException {
        Contestation c = new Contestation();
        c.setId(rs.getLong("id_contestation"));
        c.setIdSignalement(rs.getLong("id_signalement"));
        c.setIdCitoyen(rs.getLong("id_citoyen"));
        c.setMotif(rs.getString("motif"));
        c.setDateCreation(rs.getTimestamp("date_creation").toLocalDateTime());
        c.setStatutContestation(StatutContestation.valueOf(rs.getString("statut_contestation")));
        long adminId = rs.getLong("id_administrateur_decision");
        Long adminOpt = rs.wasNull() ? null : adminId;
        Timestamp tsDec = rs.getTimestamp("date_decision");
        c.hydraterDecision(rs.getString("decision_admin"), adminOpt, tsDec != null ? tsDec.toLocalDateTime() : null);
        return c;
    }
}
