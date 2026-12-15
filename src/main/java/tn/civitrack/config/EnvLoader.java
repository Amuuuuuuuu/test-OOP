package tn.civitrack.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Lightweight environment resolver combining JVM system properties,
 * OS environment variables, and optional local .env files.
 * Never logs or exposes secret values.
 */
public final class EnvLoader {
    private static volatile Map<String, String> cachedDotEnv;

    private EnvLoader() {}

    public static String get(String envKey) {
        return get(null, envKey);
    }

    public static String get(String sysPropKey, String envKey) {
        if (sysPropKey != null && !sysPropKey.isBlank()) {
            String prop = System.getProperty(sysPropKey);
            if (prop != null && !prop.isBlank()) {
                return prop.trim();
            }
        }
        if (envKey != null && !envKey.isBlank()) {
            String env = System.getenv(envKey);
            if (env != null && !env.isBlank()) {
                return env.trim();
            }
            String fromDotEnv = getDotEnvMap().get(envKey);
            if (fromDotEnv != null && !fromDotEnv.isBlank()) {
                return fromDotEnv.trim();
            }
        }
        return null;
    }

    public static String getRaw(String sysPropKey, String envKey) {
        if (sysPropKey != null && !sysPropKey.isBlank()) {
            String prop = System.getProperty(sysPropKey);
            if (prop != null) {
                return prop;
            }
        }
        if (envKey != null && !envKey.isBlank()) {
            String env = System.getenv(envKey);
            if (env != null) {
                return env;
            }
            String fromDotEnv = getDotEnvMap().get(envKey);
            if (fromDotEnv != null) {
                return fromDotEnv;
            }
        }
        return null;
    }

    public static void reload() {
        cachedDotEnv = loadDefaultDotEnv();
    }

    public static Map<String, String> loadDotEnv(Path path) {
        if (path == null || !Files.isRegularFile(path)) {
            return Map.of();
        }
        try {
            String content = Files.readString(path, StandardCharsets.UTF_8);
            return parseDotEnvContent(content);
        } catch (IOException e) {
            return Map.of();
        }
    }

    public static Map<String, String> parseDotEnvContent(String content) {
        if (content == null || content.isEmpty()) {
            return Map.of();
        }
        Map<String, String> result = new LinkedHashMap<>();
        String[] lines = content.split("\\R");
        for (String rawLine : lines) {
            String line = rawLine.trim();
            if (line.isEmpty() || line.startsWith("#")) {
                continue;
            }
            if (line.startsWith("export ")) {
                line = line.substring(7).trim();
            }
            int eqIdx = line.indexOf('=');
            if (eqIdx <= 0) {
                continue;
            }
            String key = line.substring(0, eqIdx).trim();
            if (key.isEmpty()) {
                continue;
            }
            String val = line.substring(eqIdx + 1).trim();
            if (val.length() >= 2 && ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'")))) {
                val = val.substring(1, val.length() - 1);
            } else {
                int commentIdx = val.indexOf(" #");
                if (commentIdx >= 0) {
                    val = val.substring(0, commentIdx).trim();
                }
            }
            result.put(key, val);
        }
        return Collections.unmodifiableMap(result);
    }

    private static Map<String, String> getDotEnvMap() {
        Map<String, String> map = cachedDotEnv;
        if (map == null) {
            map = loadDefaultDotEnv();
            cachedDotEnv = map;
        }
        return map;
    }

    private static Map<String, String> loadDefaultDotEnv() {
        Map<String, String> merged = new LinkedHashMap<>();
        merged.putAll(loadDotEnv(Path.of(".env")));
        merged.putAll(loadDotEnv(Path.of(".env.local")));
        return Collections.unmodifiableMap(merged);
    }
}
