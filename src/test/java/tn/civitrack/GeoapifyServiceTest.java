package tn.civitrack;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import tn.civitrack.config.GeoapifyConfig;
import tn.civitrack.model.GeoLocationSuggestion;
import tn.civitrack.model.GeoLookupResponse;
import tn.civitrack.model.ZoneGeographique;
import tn.civitrack.model.enums.TypeZone;
import tn.civitrack.service.GeoapifyService;
import tn.civitrack.service.ZoneGeographiqueService;

import static org.junit.jupiter.api.Assertions.*;

class GeoapifyServiceTest {

    @Test
    void parsesValidGeoapifyAutocompleteForwardAndReverseAndSuggestsOnlyMatchingZoneBounds() throws Exception {
        ZoneGeographique tunisCentre = new ZoneGeographique();
        tunisCentre.setId(10L);
        tunisCentre.setNom("Tunis Centre");
        tunisCentre.setTypeZone(TypeZone.QUARTIER);
        tunisCentre.setBounds(36.7900, 36.8200, 10.1600, 10.2000);

        ZoneGeographique outsideZone = new ZoneGeographique();
        outsideZone.setId(20L);
        outsideZone.setNom("La Marsa");
        outsideZone.setTypeZone(TypeZone.MUNICIPALITE);
        outsideZone.setBounds(36.8600, 36.9000, 10.3000, 10.3500);

        List<ZoneGeographique> zones = List.of(tunisCentre, outsideZone);

        AtomicReference<String> lastPath = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/geocode", ex -> {
            String query = ex.getRequestURI().getPath() + "?" + ex.getRequestURI().getRawQuery();
            lastPath.set(query);
            String payload;
            if (ex.getRequestURI().getPath().endsWith("/autocomplete")) {
                payload = """
                    {
                      "results": [
                        {
                          "formatted": "Avenue Habib Bourguiba, 1000 Tunis, Tunisie",
                          "address_line1": "Avenue Habib Bourguiba",
                          "street": "Avenue Habib Bourguiba",
                          "city": "Tunis",
                          "postcode": "1000",
                          "country": "Tunisie",
                          "lat": 36.8002,
                          "lon": 10.1816,
                          "rank": { "confidence": 0.96 }
                        },
                        {
                          "formatted": "Sousse Médina, Tunisie",
                          "city": "Sousse",
                          "lat": 35.8256,
                          "lon": 10.6369
                        }
                      ]
                    }
                    """;
            } else if (ex.getRequestURI().getPath().endsWith("/reverse")) {
                payload = """
                    {
                      "features": [
                        {
                          "properties": {
                            "formatted": "Place de l'Indépendance, Tunis",
                            "address_line1": "Place de l'Indépendance",
                            "city": "Tunis",
                            "postcode": "1000",
                            "country": "Tunisie",
                            "rank": { "confidence": 0.91 }
                          },
                          "geometry": {
                            "type": "Point",
                            "coordinates": [10.1785, 36.7991]
                          }
                        }
                      ]
                    }
                    """;
            } else {
                payload = """
                    {
                      "results": [
                        {
                          "formatted": "Rue de Marseille, Tunis",
                          "city": "Tunis",
                          "lat": 36.7985,
                          "lon": 10.1801
                        }
                      ]
                    }
                    """;
            }
            byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().set("Content-Type", "application/json");
            ex.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(bytes);
            }
        });
        server.start();

        try {
            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/geocode";
            GeoapifyConfig cfg = new GeoapifyConfig("test-geoapify-key", baseUrl, Duration.ofSeconds(3));
            GeoapifyService service = new GeoapifyService(cfg, HttpClient.newHttpClient(), new ZoneGeographiqueService());

            GeoLookupResponse autoRes = service.autocomplete("Habib Bourguiba", 36.80, 10.18, 5, zones);
            assertTrue(autoRes.available());
            assertFalse(autoRes.fallbackUsed());
            assertEquals(2, autoRes.suggestions().size());

            GeoLocationSuggestion inBounds = autoRes.suggestions().get(0);
            assertEquals("Avenue Habib Bourguiba, 1000 Tunis, Tunisie", inBounds.formatted());
            assertEquals(10L, inBounds.suggestedZoneId());
            assertEquals("Tunis Centre", inBounds.suggestedZoneName());
            assertTrue(lastPath.get().contains("apiKey=test-geoapify-key"));

            // Location outside all persisted ZoneGeographique bounds must NOT guess a zone
            GeoLocationSuggestion outBounds = autoRes.suggestions().get(1);
            assertNull(outBounds.suggestedZoneId());
            assertNull(outBounds.suggestedZoneName());

            GeoLookupResponse forwardRes = service.forwardGeocode("Rue de Marseille", 3, zones);
            assertTrue(forwardRes.available());
            assertEquals(1, forwardRes.suggestions().size());
            assertEquals(10L, forwardRes.suggestions().get(0).suggestedZoneId());

            GeoLookupResponse reverseRes = service.reverseGeocode(36.7991, 10.1785, zones);
            assertTrue(reverseRes.available());
            assertEquals("Place de l'Indépendance, Tunis", reverseRes.suggestions().get(0).formatted());
            assertEquals(10L, reverseRes.suggestions().get(0).suggestedZoneId());
        } finally {
            server.stop(0);
        }
    }

    @Test
    void handlesMissingKeyRateLimitMalformedJsonInvalidCoordsAndNetworkFailuresGracefully() throws Exception {
        AtomicInteger callsWhenNoKey = new AtomicInteger();
        GeoapifyService unconfigured = new GeoapifyService(
            new GeoapifyConfig(null, null, Duration.ofSeconds(2)),
            HttpClient.newHttpClient(),
            new ZoneGeographiqueService()
        );
        GeoLookupResponse noKeyAuto = unconfigured.autocomplete("Avenue Habib", 36.80, 10.18, 5, List.of());
        assertFalse(noKeyAuto.available());
        assertTrue(noKeyAuto.fallbackUsed());
        assertEquals("NOT_CONFIGURED", noKeyAuto.status());
        assertEquals(0, callsWhenNoKey.get());

        // Invalid coordinates reject strictly
        assertThrows(IllegalArgumentException.class, () -> unconfigured.reverseGeocode(95.0, 10.0, List.of()));
        assertThrows(IllegalArgumentException.class, () -> unconfigured.reverseGeocode(36.8, 190.0, List.of()));

        // Mock HTTP 429 rate-limit and malformed JSON
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/geocode", ex -> {
            String path = ex.getRequestURI().getPath();
            if (path.endsWith("/autocomplete")) {
                byte[] bytes = "{\"error\":\"Too many requests\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(429, bytes.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
            } else if (path.endsWith("/search")) {
                byte[] bytes = "{broken-json".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
            } else {
                byte[] bytes = "{\"error\":\"Upstream\"}".getBytes(StandardCharsets.UTF_8);
                ex.sendResponseHeaders(502, bytes.length);
                try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
            }
        });
        server.start();

        try {
            String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1/geocode";
            GeoapifyService service = new GeoapifyService(
                new GeoapifyConfig("test-key", baseUrl, Duration.ofSeconds(2)),
                HttpClient.newHttpClient(),
                new ZoneGeographiqueService()
            );

            GeoLookupResponse rateLimited = service.autocomplete("Tunis", null, null, 5, List.of());
            assertFalse(rateLimited.available());
            assertTrue(rateLimited.fallbackUsed());
            assertEquals("RATE_LIMITED", rateLimited.status());
            assertTrue(rateLimited.suggestions().isEmpty());

            GeoLookupResponse malformed = service.forwardGeocode("Tunis", 5, List.of());
            assertFalse(malformed.available());
            assertTrue(malformed.fallbackUsed());
            assertEquals("INVALID_RESPONSE", malformed.status());

            GeoLookupResponse upstreamErr = service.reverseGeocode(36.80, 10.18, List.of());
            assertFalse(upstreamErr.available());
            assertTrue(upstreamErr.fallbackUsed());
            assertEquals("UPSTREAM_ERROR", upstreamErr.status());
        } finally {
            server.stop(0);
        }

        // Network outage fallback (closed local port)
        int closedPort;
        try (ServerSocket ss = new ServerSocket(0)) {
            closedPort = ss.getLocalPort();
        }
        GeoapifyService offlineService = new GeoapifyService(
            new GeoapifyConfig("test-key", "http://127.0.0.1:" + closedPort + "/v1/geocode", Duration.ofSeconds(1)),
            HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(1)).build(),
            new ZoneGeographiqueService()
        );
        GeoLookupResponse netErr = offlineService.forwardGeocode("Avenue Habib Bourguiba", 5, List.of());
        assertFalse(netErr.available());
        assertTrue(netErr.fallbackUsed());
        assertEquals("NETWORK_ERROR", netErr.status());
    }
}
