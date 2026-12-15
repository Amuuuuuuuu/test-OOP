package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import tn.civitrack.model.Service;
import tn.civitrack.model.enums.TypeProbleme;

public class ServiceDAO {
    public List<Service> listerTous(Connection conn) throws SQLException {
        String sql = "SELECT id_service, nom, description, email, telephone, actif FROM service ORDER BY nom";
        List<Service> list = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Service s = new Service();
                s.setId(rs.getLong("id_service"));
                s.setNom(rs.getString("nom"));
                s.setDescription(rs.getString("description"));
                s.setEmail(rs.getString("email"));
                s.setTelephone(rs.getString("telephone"));
                s.setActif(rs.getBoolean("actif"));
                chargerCompetencesEtZones(s, conn);
                list.add(s);
            }
        }
        return list;
    }

    public Optional<Service> trouverParId(long idService, Connection conn) throws SQLException {
        String sql = "SELECT id_service, nom, description, email, telephone, actif FROM service WHERE id_service = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idService);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return Optional.empty();
                Service s = new Service();
                s.setId(rs.getLong("id_service"));
                s.setNom(rs.getString("nom"));
                s.setDescription(rs.getString("description"));
                s.setEmail(rs.getString("email"));
                s.setTelephone(rs.getString("telephone"));
                s.setActif(rs.getBoolean("actif"));
                chargerCompetencesEtZones(s, conn);
                return Optional.of(s);
            }
        }
    }

    private void chargerCompetencesEtZones(Service s, Connection conn) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT type_probleme FROM competence_service WHERE id_service = ?")) {
            ps.setLong(1, s.getId());
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    s.getCompetences().add(TypeProbleme.valueOf(rs.getString("type_probleme")));
                }
            }
        }
        try (PreparedStatement ps = conn.prepareStatement("SELECT id_zone FROM service_zone WHERE id_service = ?")) {
            ps.setLong(1, s.getId());
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    s.getZoneIds().add(rs.getLong("id_zone"));
                }
            }
        }
    }

    public long creer(Service s, Connection conn) throws SQLException {
        String sql = "INSERT INTO service (nom, description, email, telephone, actif) VALUES (?, ?, ?, ?, ?)";
        try (PreparedStatement ps = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            ps.setString(1, s.getNom());
            ps.setString(2, s.getDescription());
            ps.setString(3, s.getEmail());
            ps.setString(4, s.getTelephone());
            ps.setBoolean(5, s.isActif());
            ps.executeUpdate();
            try (ResultSet rs = ps.getGeneratedKeys()) {
                if (rs.next()) {
                    s.setId(rs.getLong(1));
                    return s.getId();
                }
            }
        }
        throw new SQLException("Impossible de créer le service");
    }

    public void mettreAJour(Service s, Connection conn) throws SQLException {
        String sql = "UPDATE service SET nom = ?, description = ?, email = ?, telephone = ?, actif = ? WHERE id_service = ?";
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, s.getNom());
            ps.setString(2, s.getDescription());
            ps.setString(3, s.getEmail());
            ps.setString(4, s.getTelephone());
            ps.setBoolean(5, s.isActif());
            ps.setLong(6, s.getId());
            ps.executeUpdate();
        }
    }

    public void definirCompetences(long idService, List<TypeProbleme> competences, Connection conn) throws SQLException {
        try (PreparedStatement del = conn.prepareStatement("DELETE FROM competence_service WHERE id_service = ?")) {
            del.setLong(1, idService);
            del.executeUpdate();
        }
        if (competences == null || competences.isEmpty()) return;
        String insSql = "INSERT INTO competence_service (id_service, type_probleme) VALUES (?, ?)";
        try (PreparedStatement ins = conn.prepareStatement(insSql)) {
            for (TypeProbleme tp : competences.stream().distinct().toList()) {
                ins.setLong(1, idService);
                ins.setString(2, tp.name());
                ins.addBatch();
            }
            ins.executeBatch();
        }
    }

    public void definirZones(long idService, List<Long> zoneIds, Connection conn) throws SQLException {
        try (PreparedStatement del = conn.prepareStatement("DELETE FROM service_zone WHERE id_service = ?")) {
            del.setLong(1, idService);
            del.executeUpdate();
        }
        if (zoneIds == null || zoneIds.isEmpty()) return;
        String insSql = "INSERT INTO service_zone (id_service, id_zone) VALUES (?, ?)";
        try (PreparedStatement ins = conn.prepareStatement(insSql)) {
            for (Long zid : zoneIds.stream().distinct().toList()) {
                ins.setLong(1, idService);
                ins.setLong(2, zid);
                ins.addBatch();
            }
            ins.executeBatch();
        }
    }
}
