package tn.civitrack.model;

import java.util.List;

public record GeoLookupResponse(
    boolean available,
    boolean fallbackUsed,
    String status,
    String message,
    List<GeoLocationSuggestion> suggestions
) {
    public static GeoLookupResponse ok(List<GeoLocationSuggestion> suggestions) {
        List<GeoLocationSuggestion> safeList = suggestions != null ? List.copyOf(suggestions) : List.of();
        return new GeoLookupResponse(true, false, "OK", safeList.isEmpty() ? "Aucun résultat trouvé." : "", safeList);
    }

    public static GeoLookupResponse fallback(String status, String message) {
        return new GeoLookupResponse(false, true, status, message, List.of());
    }
}
