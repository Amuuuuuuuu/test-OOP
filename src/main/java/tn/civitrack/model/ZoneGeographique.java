package tn.civitrack.model;

import java.util.Objects;
import tn.civitrack.model.enums.TypeZone;

public class ZoneGeographique {
    private long id;
    private ZoneGeographique zoneParent;
    private String nom;
    private TypeZone typeZone;
    private String codePostal;
    private String description;
    private double minLat;
    private double maxLat;
    private double minLng;
    private double maxLng;

    public long getId() { return id; }
    public void setId(long id) { this.id = id; }

    public ZoneGeographique getZoneParent() { return zoneParent; }
    public void setZoneParent(ZoneGeographique parent) {
        if (parent != null) {
            if (parent == this || (this.id > 0 && parent.getId() == this.id)) {
                throw new IllegalArgumentException("Une zone ne peut pas être son propre parent");
            }
            if (parent.estSousZoneDe(this)) {
                throw new IllegalArgumentException("Cycle interdit dans la hiérarchie ZoneGeographique");
            }
        }
        this.zoneParent = parent;
    }

    public String getNom() { return nom; }
    public void setNom(String nom) { this.nom = nom; }

    public TypeZone getTypeZone() { return typeZone; }
    public void setTypeZone(TypeZone typeZone) { this.typeZone = typeZone; }

    public String getCodePostal() { return codePostal; }
    public void setCodePostal(String codePostal) { this.codePostal = codePostal; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public void setBounds(double minLat, double maxLat, double minLng, double maxLng) {
        this.minLat = minLat;
        this.maxLat = maxLat;
        this.minLng = minLng;
        this.maxLng = maxLng;
    }

    public boolean contientCoordonnees(double lat, double lng) {
        if (minLat == 0 && maxLat == 0 && minLng == 0 && maxLng == 0) return false;
        return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
    }

    public boolean estSousZoneDe(ZoneGeographique zone) {
        if (zone == null) return false;
        ZoneGeographique cursor = this.zoneParent;
        while (cursor != null) {
            if (cursor == zone || (cursor.getId() > 0 && Objects.equals(cursor.getId(), zone.getId()))) {
                return true;
            }
            cursor = cursor.getZoneParent();
        }
        return false;
    }

    public ZoneGeographique obtenirZoneParente() {
        return zoneParent;
    }
}
