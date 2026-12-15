package tn.civitrack.service;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.TypeZone;

public class ZoneGeographiqueService {
    public Optional<ZoneGeographique> determinerZone(double latitude, double longitude, List<ZoneGeographique> zones) {
        return zones.stream()
            .filter(z -> z.contientCoordonnees(latitude, longitude))
            .max(Comparator.comparingInt(z -> rank(z.getTypeZone())));
    }

    public ZoneGeographique validerZoneManuelle(Long idZone, List<ZoneGeographique> zones) {
        if (idZone == null) {
            throw new IllegalArgumentException("Sélection manuelle de zone requise");
        }
        return zones.stream()
            .filter(z -> z.getId() == idZone)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Zone géographique introuvable"));
    }

    private int rank(TypeZone type) {
        return switch (type) {
            case QUARTIER -> 4;
            case MUNICIPALITE -> 3;
            case DELEGATION -> 2;
            case GOUVERNORAT -> 1;
        };
    }
}
