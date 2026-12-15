package tn.civitrack.config;

import java.time.Duration;

/**
 * Backend-only Geoapify API configuration.
 * Never expose GEOAPIFY_API_KEY in logs, HTTP error bodies, or frontend code.
 */
public final class GeoapifyConfig {
    public static final String DEFAULT_BASE_URL = "https://api.geoapify.com/v1/geocode";

    private final String apiKey;
    private final String baseUrl;
    private final Duration timeout;

    public GeoapifyConfig(String apiKey, String baseUrl, Duration timeout) {
        this.apiKey = (apiKey != null && !apiKey.isBlank()) ? apiKey.trim() : null;
        String cleanUrl = (baseUrl != null && !baseUrl.isBlank()) ? baseUrl.trim() : DEFAULT_BASE_URL;
        this.baseUrl = cleanUrl.endsWith("/") ? cleanUrl.substring(0, cleanUrl.length() - 1) : cleanUrl;
        this.timeout = timeout != null ? timeout : Duration.ofSeconds(6);
    }

    public static GeoapifyConfig fromEnv() {
        String key = EnvLoader.get("civitrack.geoapify.apiKey", "GEOAPIFY_API_KEY");
        String baseUrl = EnvLoader.get("civitrack.geoapify.baseUrl", "GEOAPIFY_BASE_URL");
        return new GeoapifyConfig(key, baseUrl, Duration.ofSeconds(6));
    }

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    public String getApiKey() {
        return apiKey;
    }

    public String getBaseUrl() {
        return baseUrl;
    }

    public Duration getTimeout() {
        return timeout;
    }

    @Override
    public String toString() {
        return "GeoapifyConfig{baseUrl='" + baseUrl + "', configured=" + isConfigured() + "}";
    }
}
