package tn.civitrack;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import tn.civitrack.navigation.Route;
import tn.civitrack.presentation.components.IconManager;

import static org.junit.jupiter.api.Assertions.*;

class IconManagerTest {

    @Test
    void allBundledSvgIconsArePresentAndParseable() throws IOException {
        Path iconDir = Paths.get("src/main/resources/Icon");
        assertTrue(Files.isDirectory(iconDir), "Expected src/main/resources/Icon directory to exist");

        List<Path> svgFiles;
        try (Stream<Path> stream = Files.list(iconDir)) {
            svgFiles = stream
                .filter(p -> Files.isRegularFile(p) && p.getFileName().toString().endsWith(".svg"))
                .toList();
        }

        assertEquals(134, svgFiles.size(), "Expected all 134 official SVG icon files");

        for (Path svgFile : svgFiles) {
            String name = svgFile.getFileName().toString().replaceFirst("\\.svg$", "");
            assertTrue(IconManager.hasIcon(name), "Missing or unparseable SVG path for " + name);
            String d = IconManager.loadPathData(name);
            assertNotNull(d, name);
            assertFalse(d.isBlank(), name);
        }
    }

    @Test
    void allNavigationRoutesResolveToExistingSvgAssets() {
        for (Route route : Route.values()) {
            String iconName = route.getIconName();
            assertNotNull(iconName, route.name());
            assertFalse(iconName.isBlank(), route.name());
            assertTrue(
                IconManager.hasIcon(iconName),
                "Route " + route.name() + " icon '" + iconName + "' must exist in Icon/"
            );
        }
    }

    @Test
    void resolvesLegacyAliasesAndShellIcons() {
        assertEquals("lock", IconManager.resolveIconName("login"));
        assertEquals("engineering", IconManager.resolveIconName("build_circle"));
        assertEquals("engineering", IconManager.resolveIconName("build"));
        assertEquals("engineering", IconManager.resolveIconName("construction"));
        assertEquals("settings", IconManager.resolveIconName("miscellaneous_services"));
        assertEquals("analytics", IconManager.resolveIconName("insights"));
        assertEquals("task_alt", IconManager.resolveIconName("thumb_up"));
        assertEquals("delete_outline", IconManager.resolveIconName("delete_sweep"));
        assertEquals("delete_outline", IconManager.resolveIconName("delete"));
        assertEquals("location_city", IconManager.resolveIconName("chair"));
        assertEquals("edit_road", IconManager.resolveIconName("texture"));
        assertEquals("accessibility_new", IconManager.resolveIconName("directions_walk"));
        assertEquals("add_business", IconManager.resolveIconName("storefront"));
        assertEquals("place", IconManager.resolveIconName("local_parking"));
        assertEquals("verified_user", IconManager.resolveIconName("verified"));
        assertEquals("info", IconManager.resolveIconName("help_outline"));
        assertEquals("event_busy", IconManager.resolveIconName("event_repeat"));
        assertEquals("expand_more", IconManager.resolveIconName("arrow_downward"));
        assertEquals("remove", IconManager.resolveIconName("horizontal_rule"));
        assertEquals("rate_review", IconManager.resolveIconName("chat_bubble_outline"));
        assertEquals("apartment", IconManager.resolveIconName("domain"));
        assertEquals("block", IconManager.resolveIconName("person_off"));
        assertEquals("refresh", IconManager.resolveIconName("update"));
        assertEquals("visibility", IconManager.resolveIconName("visibility_off"));

        for (String name : List.of(
            "menu", "menu_open", "chevron_right", "notifications", "notifications_active",
            "error_outline", "refresh", "warning", "logout",
            "delete_sweep", "chair", "build", "delete", "texture", "directions_walk",
            "storefront", "local_parking", "verified", "help_outline", "event_repeat",
            "arrow_downward", "horizontal_rule", "chat_bubble_outline", "domain",
            "person_off", "update", "visibility_off"
        )) {
            assertTrue(IconManager.hasIcon(name), "Expected icon/alias to resolve: " + name);
        }
    }

    @Test
    void allStaticWebMaterialSymbolsResolveToExistingSvgAssets() throws IOException {
        Path webDir = Paths.get("src/main/resources/web");
        assertTrue(Files.isDirectory(webDir));

        var pattern = java.util.regex.Pattern.compile(
            "class=\"[^\"]*material-symbols-outlined[^\"]*\"[^>]*>\\s*([a-z0-9_]+)\\s*<"
        );

        try (Stream<Path> files = Files.walk(webDir)) {
            for (Path file : files.filter(p -> Files.isRegularFile(p) && (p.toString().endsWith(".html") || p.toString().endsWith(".js"))).toList()) {
                String content = Files.readString(file);
                var matcher = pattern.matcher(content);
                while (matcher.find()) {
                    String iconName = matcher.group(1);
                    assertTrue(
                        IconManager.hasIcon(iconName),
                        "Unresolved Material Symbol '" + iconName + "' in " + file
                    );
                }
            }
        }
    }

    @Test
    void loadPathMapReturnsRequestedValidIconsAndSkipsUnknown() {
        assertFalse(IconManager.hasIcon("non_existent_icon_xyz"));
        assertNull(IconManager.loadPathData("non_existent_icon_xyz"));

        Map<String, String> map = IconManager.loadPathMap(List.of(
            "map",
            "dashboard",
            "construction",
            "delete_sweep",
            "chair",
            "build",
            "non_existent_icon_xyz"
        ));
        assertEquals(6, map.size());
        assertTrue(map.containsKey("map"));
        assertTrue(map.containsKey("dashboard"));
        assertTrue(map.containsKey("construction"));
        assertTrue(map.containsKey("delete_sweep"));
        assertTrue(map.containsKey("chair"));
        assertTrue(map.containsKey("build"));
        assertFalse(map.containsKey("non_existent_icon_xyz"));
    }
}
