package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import tn.civitrack.model.Intervention;
import tn.civitrack.model.enums.StatutIntervention;

public class InterventionDAO {
    public List<Intervention> listerParSignalement(long idSignalement, Connection conn) throws SQLException {
        String sql = """
            SELECT id_intervention, id_affectation, id_signalement, id_agent_responsable,
                   date_programmation, date_debut, date_fin, date_annulation, motif_annulation,
                   duree_estimee, nom_equipe, statut, description_travaux, observation
            FROM intervention WHERE id_signalement = ? ORDER BY date_programmation DESC
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                List<Intervention> list = new ArrayList<>();
                while (rs.next()) {
                    Intervention i = new Intervention();
                    i.setId(rs.getLong("id_intervention"));
                    i.setIdAffectation(rs.getLong("id_affectation"));
                    i.setIdSignalement(rs.getLong("id_signalement"));
                    long agt = rs.getLong("id_agent_responsable");
                    i.setIdAgentResponsable(rs.wasNull() ? null : agt);
                    i.setDateProgrammation(rs.getTimestamp("date_programmation").toLocalDateTime());
                    i.setDureeEstimee(rs.getInt("duree_estimee"));
                    i.setNomEquipe(rs.getString("nom_equipe"));
                    i.enregistrerTravaux(rs.getString("description_travaux"), rs.getString("observation"));
                    Timestamp tsDeb = rs.getTimestamp("date_debut");
                    Timestamp tsFin = rs.getTimestamp("date_fin");
                    Timestamp tsAnn = rs.getTimestamp("date_annulation");
                    i.hydraterEtat(
                        StatutIntervention.valueOf(rs.getString("statut")),
                        tsDeb != null ? tsDeb.toLocalDateTime() : null,
                        tsFin != null ? tsFin.toLocalDateTime() : null,
                        tsAnn != null ? tsAnn.toLocalDateTime() : null,
                        rs.getString("motif_annulation")
                    );
                    list.add(i);
                }
                return list;
            }
        }
    }

    public List<Intervention> listerParService(long idService, Connection conn) throws SQLException {
        String sql = """
            SELECT i.id_intervention, i.id_affectation, i.id_signalement, i.id_agent_responsable,
                   i.date_programmation, i.date_debut, i.date_fin, i.date_annulation, i.motif_annulation,
                   i.duree_estimee, i.nom_equipe, i.statut, i.description_travaux, i.observation
            FROM intervention i
            JOIN affectation a ON a.id_affectation = i.id_affectation
            WHERE a.id_service = ?
            ORDER BY i.date_programmation DESC
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idService);
            try (ResultSet rs = ps.executeQuery()) {
                List<Intervention> list = new ArrayList<>();
                while (rs.next()) {
                    Intervention i = new Intervention();
                    i.setId(rs.getLong("id_intervention"));
                    i.setIdAffectation(rs.getLong("id_affectation"));
                    i.setIdSignalement(rs.getLong("id_signalement"));
                    long agt = rs.getLong("id_agent_responsable");
                    i.setIdAgentResponsable(rs.wasNull() ? null : agt);
                    i.setDateProgrammation(rs.getTimestamp("date_programmation").toLocalDateTime());
                    i.setDureeEstimee(rs.getInt("duree_estimee"));
                    i.setNomEquipe(rs.getString("nom_equipe"));
                    i.enregistrerTravaux(rs.getString("description_travaux"), rs.getString("observation"));
                    Timestamp tsDeb = rs.getTimestamp("date_debut");
                    Timestamp tsFin = rs.getTimestamp("date_fin");
                    Timestamp tsAnn = rs.getTimestamp("date_annulation");
                    i.hydraterEtat(
                        StatutIntervention.valueOf(rs.getString("statut")),
                        tsDeb != null ? tsDeb.toLocalDateTime() : null,
                        tsFin != null ? tsFin.toLocalDateTime() : null,
                        tsAnn != null ? tsAnn.toLocalDateTime() : null,
                        rs.getString("motif_annulation")
                    );
                    list.add(i);
                }
                return list;
            }
        }
    }

    public long creer(Intervention i, Connection conn) throws SQLException {
        String sql = """
            INSERT INTO intervention (
                id_affectation, id_signalement, id_agent_responsable,
                date_programmation, duree_estimee, nom_equipe, statut, observation
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, i.getIdAffectation());
            ps.setLong(2, i.getIdSignalement());
            if (i.getIdAgentResponsable() == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, i.getIdAgentResponsable());
            ps.setTimestamp(4, Timestamp.valueOf(i.getDateProgrammation()));
            ps.setInt(5, i.getDureeEstimee());
            ps.setString(6, i.getNomEquipe());
            ps.setString(7, i.getStatut().name());
            ps.setString(8, i.getObservation());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    i.setId(rs.getLong(1));
                    return i.getId();
                }
            }
        }
        throw new SQLException("Echec création intervention");
    }

    public void mettreAJourEtat(Intervention i, Connection conn) throws SQLException {
        String sql = """
            UPDATE intervention
            SET date_programmation = ?, date_debut = ?, date_fin = ?,
                date_annulation = ?, motif_annulation = ?, statut = ?,
                description_travaux = ?, observation = ?
            WHERE id_intervention = ?
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setTimestamp(1, Timestamp.valueOf(i.getDateProgrammation()));
            ps.setTimestamp(2, i.getDateDebut() != null ? Timestamp.valueOf(i.getDateDebut()) : null);
            ps.setTimestamp(3, i.getDateFin() != null ? Timestamp.valueOf(i.getDateFin()) : null);
            ps.setTimestamp(4, i.getDateAnnulation() != null ? Timestamp.valueOf(i.getDateAnnulation()) : null);
            ps.setString(5, i.getMotifAnnulation());
            ps.setString(6, i.getStatut().name());
            ps.setString(7, i.getDescriptionTravaux());
            ps.setString(8, i.getObservation());
            ps.setLong(9, i.getId());
            ps.executeUpdate();
        }
    }
}
