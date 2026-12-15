package tn.civitrack.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import tn.civitrack.config.GeoapifyConfig;
import tn.civitrack.model.GeoLocationSuggestion;
import tn.civitrack.model.GeoLookupResponse;
import tn.civitrack.model.ZoneGeographique;

/**
 * Backend Geoapify client for address autocomplete, forward geocoding,
 * and reverse geocoding. Preserves Leaflet/OSM rendering and never alters
 * ZoneGeographique assignment unless validated against persisted zone bounds.
 */
public class GeoapifyService {
    private static final System.Logger LOG = System.getLogger(GeoapifyService.class.getName());

    private final GeoapifyConfig config;
    private final HttpClient httpClient;
    private final ZoneGeographiqueService zoneService;
    private final ObjectMapper mapper = new ObjectMapper();

    public GeoapifyService() {
        this(GeoapifyConfig.fromEnv());
    }

    public GeoapifyService(GeoapifyConfig config) {
        this(
            config,
            HttpClient.newBuilder()
                .connectTimeout(config != null ? config.getTimeout() : GeoapifyConfig.fromEnv().getTimeout())
                .build(),
            new ZoneGeographiqueService()
        );
    }

    public GeoapifyService(GeoapifyConfig config, HttpClient httpClient, ZoneGeographiqueService zoneService) {
        this.config = config != null ? config : GeoapifyConfig.fromEnv();
        this.httpClient = httpClient != null
            ? httpClient
            : HttpClient.newBuilder().connectTimeout(this.config.getTimeout()).build();
        this.zoneService = zoneService != null ? zoneService : new ZoneGeographiqueService();
    }

    public GeoLookupResponse autocomplete(
        String text,
        Double biasLat,
        Double biasLng,
        Integer limit,
        List<ZoneGeographique> zones
    ) {
        String clean = text != null ? text.trim() : "";
        if (clean.length() < 2) {
            return GeoLookupResponse.ok(List.of());
        }
        if (!config.isConfigured()) {
            return GeoLookupResponse.fallback("NOT_CONFIGURED", "Service de géocodage non configuré — saisie manuelle active.");
        }

        int boundedLimit = clampLimit(limit);
        StringBuilder url = new StringBuilder(config.getBaseUrl())
            .append("/autocomplete?text=").append(encode(clean))
            .append("&lang=fr&limit=").append(boundedLimit)
            .append("&format=json");

        if (isValidLatLng(biasLat, biasLng)) {
            url.append("&bias=proximity:").append(biasLng).append(',').append(biasLat);
        }
        url.append("&apiKey=").append(encode(config.getApiKey()));

        return executeGeoRequest("autocomplete", url.toString(), zones);
    }

    public GeoLookupResponse forwardGeocode(String address, Integer limit, List<ZoneGeographique> zones) {
        String clean = address != null ? address.trim() : "";
        if (clean.length() < 2) {
            return GeoLookupResponse.ok(List.of());
        }
        if (!config.isConfigured()) {
            return GeoLookupResponse.fallback("NOT_CONFIGURED", "Service de géocodage non configuré — saisie manuelle active.");
        }

        int boundedLimit = clampLimit(limit);
        String url = config.getBaseUrl()
            + "/search?text=" + encode(clean)
            + "&lang=fr&limit=" + boundedLimit
            + "&format=json"
            + "&apiKey=" + encode(config.getApiKey());

        return executeGeoRequest("search", url, zones);
    }

    public GeoLookupResponse reverseGeocode(double latitude, double longitude, List<ZoneGeographique> zones) {
        if (!isValidLatLng(latitude, longitude)) {
            throw new IllegalArgumentException("Coordonnées géographiques invalides");
        }
        if (!config.isConfigured()) {
            return GeoLookupResponse.fallback("NOT_CONFIGURED", "Service de géocodage non configuré — saisie manuelle active.");
        }

        String url = config.getBaseUrl()
            + "/reverse?lat=" + latitude
            + "&lon=" + longitude
            + "&lang=fr&format=json"
            + "&apiKey=" + encode(config.getApiKey());

        return executeGeoRequest("reverse", url, zones);
    }

    public GeoLookupResponse parseGeoapifyPayload(String body, List<ZoneGeographique> zones) {
        if (body == null || body.isBlank()) {
            return GeoLookupResponse.fallback("INVALID_RESPONSE", "Réponse Geoapify vide.");
        }
        try {
            JsonNode root = mapper.readTree(body);
            if (!root.isObject()) {
                return GeoLookupResponse.fallback("INVALID_RESPONSE", "Format de réponse Geoapify inattendu.");
            }

            List<GeoLocationSuggestion> items = new ArrayList<>();
            JsonNode resultsNode = root.get("results");
            JsonNode featuresNode = root.get("features");

            if (resultsNode != null) {
                if (!resultsNode.isArray()) {
                    return GeoLookupResponse.fallback("INVALID_RESPONSE", "Champ results Geoapify invalide.");
                }
                for (JsonNode item : resultsNode) {
                    parseFlatResultNode(item, zones).ifPresent(items::add);
                }
                return GeoLookupResponse.ok(items);
            }

            if (featuresNode != null) {
                if (!featuresNode.isArray()) {
                    return GeoLookupResponse.fallback("INVALID_RESPONSE", "Champ features Geoapify invalide.");
                }
                for (JsonNode feature : featuresNode) {
                    parseFeatureNode(feature, zones).ifPresent(items::add);
                }
                return GeoLookupResponse.ok(items);
            }

            return GeoLookupResponse.fallback("INVALID_RESPONSE", "Réponse Geoapify sans résultats exploitables.");
        } catch (JsonProcessingException ex) {
            LOG.log(System.Logger.Level.WARNING, "Réponse JSON Geoapify invalide");
            return GeoLookupResponse.fallback("INVALID_RESPONSE", "Réponse Geoapify illisible — saisie manuelle conservée.");
        }
    }

    private GeoLookupResponse executeGeoRequest(String operation, String urlWithSecret, List<ZoneGeographique> zones) {
        try {
            HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(urlWithSecret))
                .timeout(config.getTimeout())
                .header("Accept", "application/json")
                .GET()
                .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            int status = response.statusCode();
            if (status == 429) {
                LOG.log(System.Logger.Level.WARNING, "Geoapify {0} limité par quota (HTTP 429)", operation);
                return GeoLookupResponse.fallback("RATE_LIMITED", "Quota de géocodage temporairement atteint — saisie manuelle active.");
            }
            if (status == 401 || status == 403) {
                LOG.log(System.Logger.Level.WARNING, "Geoapify {0} refusé (HTTP {1})", operation, status);
                return GeoLookupResponse.fallback("AUTH_ERROR", "Clé Geoapify refusée — saisie manuelle active.");
            }
            if (status < 200 || status >= 300) {
                LOG.log(System.Logger.Level.WARNING, "Geoapify {0} erreur HTTP {1}", operation, status);
                return GeoLookupResponse.fallback("UPSTREAM_ERROR", "Service de géocodage temporairement indisponible.");
            }

            return parseGeoapifyPayload(response.body(), zones);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            LOG.log(System.Logger.Level.WARNING, "Requête Geoapify {0} interrompue", operation);
            return GeoLookupResponse.fallback("NETWORK_ERROR", "Requête de géocodage interrompue — saisie manuelle active.");
        } catch (IOException | IllegalArgumentException ex) {
            LOG.log(System.Logger.Level.WARNING, "Erreur réseau Geoapify ({0}) : {1}", operation, ex.getClass().getSimpleName());
            return GeoLookupResponse.fallback("NETWORK_ERROR", "Géocodage indisponible — saisie manuelle active.");
        }
    }

    private Optional<GeoLocationSuggestion> parseFlatResultNode(JsonNode node, List<ZoneGeographique> zones) {
        if (node == null || !node.isObject()) return Optional.empty();
        Double lat = readFiniteDouble(node.get("lat"));
        Double lon = readFiniteDouble(node.get("lon"));
        if (!isValidLatLng(lat, lon)) return Optional.empty();

        Double confidence = null;
        JsonNode rank = node.get("rank");
        if (rank != null && rank.isObject()) {
            confidence = readFiniteDouble(rank.get("confidence"));
        }

        return Optional.of(buildSuggestion(node, lat, lon, confidence, zones));
    }

    private Optional<GeoLocationSuggestion> parseFeatureNode(JsonNode feature, List<ZoneGeographique> zones) {
        if (feature == null || !feature.isObject()) return Optional.empty();
        JsonNode props = feature.get("properties");
        JsonNode geom = feature.get("geometry");
        if (props == null || !props.isObject() || geom == null || !geom.isObject()) return Optional.empty();

        JsonNode coords = geom.get("coordinates");
        Double lon = (coords != null && coords.isArray() && coords.size() >= 2) ? readFiniteDouble(coords.get(0)) : readFiniteDouble(props.get("lon"));
        Double lat = (coords != null && coords.isArray() && coords.size() >= 2) ? readFiniteDouble(coords.get(1)) : readFiniteDouble(props.get("lat"));
        if (!isValidLatLng(lat, lon)) return Optional.empty();

        Double confidence = null;
        JsonNode rank = props.get("rank");
        if (rank != null && rank.isObject()) {
            confidence = readFiniteDouble(rank.get("confidence"));
        }

        return Optional.of(buildSuggestion(props, lat, lon, confidence, zones));
    }

    private GeoLocationSuggestion buildSuggestion(
        JsonNode props,
        double lat,
        double lon,
        Double confidence,
        List<ZoneGeographique> zones
    ) {
        String addressLine1 = textOrNull(props.get("address_line1"));
        String street = textOrNull(props.get("street"));
        String city = firstNonBlank(
            textOrNull(props.get("city")),
            textOrNull(props.get("town")),
            textOrNull(props.get("village")),
            textOrNull(props.get("suburb"))
        );
        String postcode = textOrNull(props.get("postcode"));
        String country = textOrNull(props.get("country"));
        String formatted = firstNonBlank(
            textOrNull(props.get("formatted")),
            addressLine1,
            street,
            city
        );
        if (formatted == null) {
            formatted = String.format(java.util.Locale.US, "%.5f, %.5f", lat, lon);
        }

        Long suggestedZoneId = null;
        String suggestedZoneName = null;
        if (zones != null && !zones.isEmpty()) {
            Optional<ZoneGeographique> matched = zoneService.determinerZone(lat, lon, zones);
            if (matched.isPresent()) {
                suggestedZoneId = matched.get().getId();
                suggestedZoneName = matched.get().getNom();
            }
        }

        return new GeoLocationSuggestion(
            formatted,
            addressLine1,
            street,
            city,
            postcode,
            country,
            lat,
            lon,
            confidence,
            suggestedZoneId,
            suggestedZoneName
        );
    }

    private static boolean isValidLatLng(Double lat, Double lng) {
        return lat != null && lng != null
            && Double.isFinite(lat) && Double.isFinite(lng)
            && lat >= -90.0 && lat <= 90.0
            && lng >= -180.0 && lng <= 180.0;
    }

    private static Double readFiniteDouble(JsonNode n) {
        if (n == null || !n.isNumber()) return null;
        double v = n.asDouble();
        return Double.isFinite(v) ? v : null;
    }

    private static String textOrNull(JsonNode n) {
        if (n == null || n.isNull()) return null;
        String v = n.asText();
        return (v != null && !v.isBlank()) ? v.trim() : null;
    }

    private static String firstNonBlank(String... values) {
        for (String v : values) {
            if (v != null && !v.isBlank()) return v;
        }
        return null;
    }

    private static int clampLimit(Integer limit) {
        if (limit == null) return 5;
        return Math.max(1, Math.min(10, limit));
    }

    private static String encode(String raw) {
        return URLEncoder.encode(raw, StandardCharsets.UTF_8);
    }
}
