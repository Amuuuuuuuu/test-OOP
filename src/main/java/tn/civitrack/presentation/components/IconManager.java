package tn.civitrack.presentation.components;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javafx.scene.Group;
import javafx.scene.control.Labeled;
import javafx.scene.layout.StackPane;
import javafx.scene.paint.Color;
import javafx.scene.shape.Rectangle;
import javafx.scene.shape.SVGPath;

/**
 * Centralized SVG icon loader and renderer for CiviTrack's bundled Material Symbols Outlined
 * vector assets under src/main/resources/Icon/.
 * Parses single-path 24x24 SVG files into native JavaFX SVGPath nodes (zero external
 * dependencies, exact aspect ratio preservation, and CSS state coloring via .svg-icon-path).
 */
public final class IconManager {
    public static final double SIZE_XS = 14.0;
    public static final double SIZE_SM = 16.0;
    public static final double SIZE_MD = 20.0;
    public static final double SIZE_LG = 24.0;
    public static final double SIZE_XL = 32.0;

    private static final String PRIMARY_BASE_PATH = "/Icon/";
    private static final String FALLBACK_BASE_PATH = "/icons/";
    private static final String DEFAULT_FALLBACK_ICON = "info";
    private static final Pattern PATH_D_PATTERN =
        Pattern.compile("<path\\b[^>]*\\bd\\s*=\\s*\"([^\"]+)\"", Pattern.CASE_INSENSITIVE);

    private static final Map<String, String> ALIASES = Map.ofEntries(
        Map.entry("login", "lock"),
        Map.entry("build_circle", "engineering"),
        Map.entry("build", "engineering"),
        Map.entry("miscellaneous_services", "settings"),
        Map.entry("insights", "analytics"),
        Map.entry("construction", "engineering"),
        Map.entry("thumb_up", "task_alt"),
        Map.entry("delete_sweep", "delete_outline"),
        Map.entry("delete", "delete_outline"),
        Map.entry("chair", "location_city"),
        Map.entry("texture", "edit_road"),
        Map.entry("directions_walk", "accessibility_new"),
        Map.entry("storefront", "add_business"),
        Map.entry("local_parking", "place"),
        Map.entry("verified", "verified_user"),
        Map.entry("help_outline", "info"),
        Map.entry("event_repeat", "event_busy"),
        Map.entry("arrow_downward", "expand_more"),
        Map.entry("horizontal_rule", "remove"),
        Map.entry("chat_bubble_outline", "rate_review"),
        Map.entry("domain", "apartment"),
        Map.entry("person_off", "block"),
        Map.entry("update", "refresh"),
        Map.entry("visibility_off", "visibility")
    );

    private static final Map<String, String> PATH_CACHE = new ConcurrentHashMap<>();
    private static final Map<String, Boolean> MISSING_WARNED = new ConcurrentHashMap<>();

    private IconManager() {}

    public static String resolveIconName(String rawName) {
        if (rawName == null) return "";
        String cleaned = rawName.trim().toLowerCase(Locale.ROOT);
        if (cleaned.endsWith(".svg")) {
            cleaned = cleaned.substring(0, cleaned.length() - 4);
        }
        cleaned = cleaned.replaceAll("[^a-z0-9_]", "");
        return ALIASES.getOrDefault(cleaned, cleaned);
    }

    public static boolean hasIcon(String rawName) {
        return loadPathData(rawName) != null;
    }

    public static String loadPathData(String rawName) {
        String resolved = resolveIconName(rawName);
        if (resolved.isBlank()) return null;

        String cached = PATH_CACHE.get(resolved);
        if (cached != null) {
            return cached;
        }

        String d = readSvgPathFromResources(PRIMARY_BASE_PATH + resolved + ".svg");
        if (d == null) {
            d = readSvgPathFromResources(FALLBACK_BASE_PATH + resolved + ".svg");
        }
        if (d != null && !d.isBlank()) {
            PATH_CACHE.put(resolved, d);
            return d;
        }
        if (MISSING_WARNED.putIfAbsent(resolved, Boolean.TRUE) == null) {
            System.err.println("[IconManager] SVG icon not found or invalid: " + resolved + ".svg");
        }
        return null;
    }

    public static Map<String, String> loadPathMap(Collection<String> rawNames) {
        Map<String, String> result = new LinkedHashMap<>();
        if (rawNames == null) return result;
        for (String rawName : rawNames) {
            if (rawName == null || rawName.isBlank()) continue;
            String d = loadPathData(rawName);
            if (d != null) {
                result.put(rawName.trim(), d);
            }
        }
        return result;
    }

    public static StackPane createIcon(String rawName, double size) {
        return createIcon(rawName, size, null);
    }

    public static StackPane createIcon(String rawName, double size, String hexColor) {
        double safeSize = size > 0 ? size : SIZE_MD;
        String pathData = loadPathData(rawName);
        if (pathData == null && !DEFAULT_FALLBACK_ICON.equals(resolveIconName(rawName))) {
            pathData = loadPathData(DEFAULT_FALLBACK_ICON);
        }

        StackPane wrapper = new StackPane();
        wrapper.getStyleClass().add("svg-icon");
        wrapper.setMinSize(safeSize, safeSize);
        wrapper.setPrefSize(safeSize, safeSize);
        wrapper.setMaxSize(safeSize, safeSize);
        wrapper.setPickOnBounds(false);

        if (pathData != null && !pathData.isBlank()) {
            Rectangle viewBoxFrame = new Rectangle(24.0, 24.0, Color.TRANSPARENT);
            viewBoxFrame.setMouseTransparent(true);

            SVGPath svgPath = new SVGPath();
            svgPath.setContent(pathData);
            svgPath.getStyleClass().add("svg-icon-path");
            svgPath.setMouseTransparent(true);
            if (hexColor != null && !hexColor.isBlank()) {
                svgPath.setStyle("-fx-fill: " + hexColor.trim() + ";");
            }

            Group scaledGroup = new Group(viewBoxFrame, svgPath);
            double scale = safeSize / 24.0;
            scaledGroup.setScaleX(scale);
            scaledGroup.setScaleY(scale);
            scaledGroup.setMouseTransparent(true);
            wrapper.getChildren().add(scaledGroup);
        }

        return wrapper;
    }

    public static void applyIcon(Labeled control, String rawName, double size) {
        if (control == null) return;
        control.setGraphic(createIcon(rawName, size));
    }

    public static void applyIcon(Labeled control, String rawName, double size, String hexColor) {
        if (control == null) return;
        control.setGraphic(createIcon(rawName, size, hexColor));
    }

    public static void applyIcon(StackPane slot, String rawName, double size) {
        applyIcon(slot, rawName, size, null);
    }

    public static void applyIcon(StackPane slot, String rawName, double size, String hexColor) {
        if (slot == null) return;
        slot.getChildren().setAll(createIcon(rawName, size, hexColor));
    }

    private static String readSvgPathFromResources(String resourcePath) {
        try (InputStream is = IconManager.class.getResourceAsStream(resourcePath)) {
            if (is == null) return null;
            String svg = new String(is.readAllBytes(), StandardCharsets.UTF_8);
            Matcher matcher = PATH_D_PATTERN.matcher(svg);
            return matcher.find() ? matcher.group(1) : null;
        } catch (Exception e) {
            return null;
        }
    }
}
