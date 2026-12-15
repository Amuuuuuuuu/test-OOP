package tn.civitrack.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import tn.civitrack.config.AppConfig;

/**
 * Stores and retrieves attachment binaries inside AppConfig.getPrivateStorageDir()
 * with strict MIME/magic-byte validation, size caps, and canonical path confinement.
 */
public final class PieceJointeStorage {
    public static final int MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MiB
    private static final Set<String> ALLOWED_MIME = Set.of(
        "image/jpeg", "image/png", "image/webp", "image/gif"
    );
    private static final Map<String, String> MIME_TO_EXT = Map.of(
        "image/jpeg", ".jpg",
        "image/png", ".png",
        "image/webp", ".webp",
        "image/gif", ".gif"
    );

    private PieceJointeStorage() {}

    public record StoredFile(String cleanName, String relativePath, String mimeType) {}

    public static StoredFile storeBase64Image(long idSignalement, String rawFilename, String rawMimeOrDataUrl, String base64OrDataUrl) throws IOException {
        if (base64OrDataUrl == null || base64OrDataUrl.isBlank()) {
            throw new IllegalArgumentException("Contenu fichier manquant");
        }

        String declaredMime = rawMimeOrDataUrl != null ? rawMimeOrDataUrl.trim().toLowerCase(Locale.ROOT) : "";
        String b64 = base64OrDataUrl.trim();
        if (b64.startsWith("data:")) {
            int comma = b64.indexOf(',');
            if (comma < 0) throw new IllegalArgumentException("Format data URL invalide");
            String header = b64.substring(5, comma);
            int semi = header.indexOf(';');
            if (semi >= 0) declaredMime = header.substring(0, semi).trim().toLowerCase(Locale.ROOT);
            b64 = b64.substring(comma + 1);
        }

        byte[] bytes;
        try {
            bytes = Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Encodage Base64 invalide");
        }
        if (bytes.length == 0) {
            throw new IllegalArgumentException("Fichier image vide");
        }
        if (bytes.length > MAX_FILE_BYTES) {
            throw new IllegalArgumentException("Image trop volumineuse (max 5 Mo)");
        }

        String detectedMime = detectImageMime(bytes);
        if (detectedMime == null) {
            throw new IllegalArgumentException("Format image non supporté (JPEG, PNG, WebP, GIF uniquement)");
        }
        if (!declaredMime.isBlank() && !"image/jpg".equals(declaredMime) && !ALLOWED_MIME.contains(declaredMime)) {
            throw new IllegalArgumentException("Type MIME non autorisé");
        }

        String ext = MIME_TO_EXT.getOrDefault(detectedMime, ".bin");
        String safeOriginal = sanitizeFilename(rawFilename, ext);
        Path baseDir = Path.of(AppConfig.getPrivateStorageDir()).toAbsolutePath().normalize();
        String rel = "sig_" + idSignalement + "/" + UUID.randomUUID() + ext;
        Path target = baseDir.resolve(rel).normalize();
        if (!target.startsWith(baseDir)) {
            throw new SecurityException("Chemin de stockage interdit");
        }

        Files.createDirectories(target.getParent());
        Files.write(target, bytes);
        return new StoredFile(safeOriginal, rel, detectedMime);
    }

    public static String readAsDataUrl(String relativePath) throws IOException {
        if (relativePath == null || relativePath.isBlank()) {
            throw new IllegalArgumentException("Chemin fichier manquant");
        }
        Path baseDir = Path.of(AppConfig.getPrivateStorageDir()).toAbsolutePath().normalize();
        Path resolved = baseDir.resolve(relativePath).normalize();
        if (!resolved.startsWith(baseDir)) {
            throw new SecurityException("Accès fichier hors périmètre refusé");
        }
        if (!Files.isRegularFile(resolved)) {
            throw new IllegalArgumentException("Fichier pièce jointe introuvable sur disque");
        }
        byte[] bytes = Files.readAllBytes(resolved);
        String mime = detectImageMime(bytes);
        if (mime == null) mime = "application/octet-stream";
        return "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(bytes);
    }

    private static String sanitizeFilename(String raw, String fallbackExt) {
        String name = (raw == null ? "photo" + fallbackExt : Path.of(raw).getFileName().toString())
            .replaceAll("[^a-zA-Z0-9._-]", "_");
        if (name.isBlank()) name = "photo" + fallbackExt;
        if (name.length() > 200) name = name.substring(0, 200);
        return name;
    }

    private static String detectImageMime(byte[] b) {
        if (b.length >= 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (b.length >= 8 && (b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
            return "image/png";
        }
        if (b.length >= 6 && b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') {
            return "image/gif";
        }
        if (b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "image/webp";
        }
        return null;
    }
}
