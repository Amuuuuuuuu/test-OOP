package tn.civitrack.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.TypeZone;

public class ZoneGeographiqueDAO {
    public List<ZoneGeographique> listerToutes(Connection conn) throws SQLException {
        String sql = "SELECT id_zone, id_zone_parent, nom, type_zone, code_postal, description FROM zone_geographique ORDER BY id_zone";
        List<ZoneGeographique> list = new ArrayList<>();
        Map<Long, ZoneGeographique> byId = new HashMap<>();
        Map<Long, Long> parentLinks = new HashMap<>();

        try (PreparedStatement ps = conn.prepareStatement(sql); ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                ZoneGeographique z = new ZoneGeographique();
                z.setId(rs.getLong("id_zone"));
                z.setNom(rs.getString("nom"));
                z.setTypeZone(TypeZone.valueOf(rs.getString("type_zone")));
                z.setCodePostal(rs.getString("code_postal"));
                z.setDescription(rs.getString("description"));
                long p = rs.getLong("id_zone_parent");
                if (!rs.wasNull()) parentLinks.put(z.getId(), p);
                byId.put(z.getId(), z);
                list.add(z);
            }
        }
        for (Map.Entry<Long, Long> e : parentLinks.entrySet()) {
            ZoneGeographique child = byId.get(e.getKey());
            ZoneGeographique parent = byId.get(e.getValue());
            if (child != null && parent != null) {
                child.setZoneParent(parent);
            }
        }
        return list;
    }
}
