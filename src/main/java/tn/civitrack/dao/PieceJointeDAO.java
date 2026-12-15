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
import java.util.Optional;
import tn.civitrack.model.PieceJointe;
import tn.civitrack.model.enums.CategoriePieceJointe;
import tn.civitrack.model.enums.TypeFichier;

public class PieceJointeDAO {
    private static final String SELECT_COLS = """
        SELECT id_piece_jointe, id_signalement, id_intervention, id_auteur,
               nom_fichier, chemin_fichier, type_fichier, date_ajout,
               description, categorie_piece_jointe
        FROM piece_jointe
        """;

    public long creer(PieceJointe p, Connection conn) throws SQLException {
        String sql = """
            INSERT INTO piece_jointe (
                id_signalement, id_intervention, id_auteur, nom_fichier,
                chemin_fichier, type_fichier, description, categorie_piece_jointe
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """;
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setLong(1, p.getIdSignalement());
            if (p.getIdIntervention() == null) ps.setNull(2, Types.BIGINT);
            else ps.setLong(2, p.getIdIntervention());
            if (p.getIdAuteur() == null) ps.setNull(3, Types.BIGINT);
            else ps.setLong(3, p.getIdAuteur());
            ps.setString(4, p.getNomFichier());
            ps.setString(5, p.getCheminFichier());
            ps.setString(6, p.getTypeFichier().name());
            ps.setString(7, p.getDescription());
            ps.setString(8, p.getCategoriePieceJointe().name());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    long id = rs.getLong(1);
                    p.setId(id);
                    return id;
                }
            }
        }
        throw new SQLException("Echec création pièce jointe");
    }

    public List<PieceJointe> listerParSignalement(long idSignalement, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(
                SELECT_COLS + " WHERE id_signalement = ? ORDER BY date_ajout ASC")) {
            ps.setLong(1, idSignalement);
            try (ResultSet rs = ps.executeQuery()) {
                List<PieceJointe> list = new ArrayList<>();
                while (rs.next()) list.add(mapRow(rs));
                return list;
            }
        }
    }

    public List<PieceJointe> listerParIntervention(long idIntervention, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(
                SELECT_COLS + " WHERE id_intervention = ? ORDER BY date_ajout ASC")) {
            ps.setLong(1, idIntervention);
            try (ResultSet rs = ps.executeQuery()) {
                List<PieceJointe> list = new ArrayList<>();
                while (rs.next()) list.add(mapRow(rs));
                return list;
            }
        }
    }

    public Optional<PieceJointe> trouverParId(long idPieceJointe, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement(SELECT_COLS + " WHERE id_piece_jointe = ?")) {
            ps.setLong(1, idPieceJointe);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? Optional.of(mapRow(rs)) : Optional.empty();
            }
        }
    }

    private PieceJointe mapRow(ResultSet rs) throws SQLException {
        PieceJointe p = new PieceJointe();
        p.setId(rs.getLong("id_piece_jointe"));
        p.setIdSignalement(rs.getLong("id_signalement"));
        long idInt = rs.getLong("id_intervention");
        p.setIdIntervention(rs.wasNull() ? null : idInt);
        long idAut = rs.getLong("id_auteur");
        p.setIdAuteur(rs.wasNull() ? null : idAut);
        p.setNomFichier(rs.getString("nom_fichier"));
        p.setCheminFichier(rs.getString("chemin_fichier"));
        p.setTypeFichier(TypeFichier.valueOf(rs.getString("type_fichier")));
        Timestamp ts = rs.getTimestamp("date_ajout");
        if (ts != null) p.setDateAjout(ts.toLocalDateTime());
        p.setDescription(rs.getString("description"));
        p.setCategoriePieceJointe(CategoriePieceJointe.valueOf(rs.getString("categorie_piece_jointe")));
        return p;
    }
}
