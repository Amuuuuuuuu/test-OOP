package tn.civitrack.config;

import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Validated Brevo SMTP configuration (STARTTLS on port 587 by default).
 * Never logs or prints SMTP credentials in toString() or error messages.
 */
public final class BrevoSmtpConfig {
    public static final int DEFAULT_PORT = 587;
    public static final String DEFAULT_SENDER_NAME = "CiviTrack";
    private static final Pattern EMAIL_DOMAIN_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$");

    private final String host;
    private final int port;
    private final String portParseError;
    private final String login;
    private final String key;
    private final String senderEmail;
    private final String senderName;
    private final boolean startTlsEnabled;
    private final boolean startTlsRequired;
    private final int connectTimeoutMs;
    private final int ioTimeoutMs;

    public BrevoSmtpConfig(
        String host,
        int port,
        String login,
        String key,
        String senderEmail,
        String senderName,
        boolean startTlsEnabled,
        boolean startTlsRequired,
        int connectTimeoutMs,
        int ioTimeoutMs
    ) {
        this(host, port, null, login, key, senderEmail, senderName, startTlsEnabled, startTlsRequired, connectTimeoutMs, ioTimeoutMs);
    }

    private BrevoSmtpConfig(
        String host,
        int port,
        String portParseError,
        String login,
        String key,
        String senderEmail,
        String senderName,
        boolean startTlsEnabled,
        boolean startTlsRequired,
        int connectTimeoutMs,
        int ioTimeoutMs
    ) {
        this.host = trimOrNull(host);
        this.port = port;
        this.portParseError = portParseError;
        this.login = trimOrNull(login);
        this.key = key != null && !key.isBlank() ? key : null;
        this.senderEmail = trimOrNull(senderEmail);
        String cleanName = trimOrNull(senderName);
        this.senderName = cleanName != null ? cleanName : DEFAULT_SENDER_NAME;
        this.startTlsEnabled = startTlsEnabled;
        this.startTlsRequired = startTlsRequired;
        this.connectTimeoutMs = connectTimeoutMs > 0 ? connectTimeoutMs : 5000;
        this.ioTimeoutMs = ioTimeoutMs > 0 ? ioTimeoutMs : 8000;
    }

    public static BrevoSmtpConfig fromEnv() {
        String host = EnvLoader.get("civitrack.brevo.host", "BREVO_SMTP_HOST");
        String portRaw = EnvLoader.get("civitrack.brevo.port", "BREVO_SMTP_PORT");
        int port = DEFAULT_PORT;
        String portErr = null;
        if (portRaw != null) {
            try {
                port = Integer.parseInt(portRaw);
            } catch (NumberFormatException ex) {
                port = -1;
                portErr = "BREVO_SMTP_PORT invalide";
            }
        }
        String login = EnvLoader.get("civitrack.brevo.login", "BREVO_SMTP_LOGIN");
        String key = EnvLoader.getRaw("civitrack.brevo.key", "BREVO_SMTP_KEY");
        String senderEmail = EnvLoader.get("civitrack.brevo.senderEmail", "BREVO_SENDER_EMAIL");
        String senderName = EnvLoader.get("civitrack.brevo.senderName", "BREVO_SENDER_NAME");

        return new BrevoSmtpConfig(
            host,
            port,
            portErr,
            login,
            key,
            senderEmail,
            senderName,
            true,
            true,
            5000,
            8000
        );
    }

    public List<String> validate() {
        List<String> errors = new ArrayList<>();
        if (host == null) {
            errors.add("BREVO_SMTP_HOST manquant");
        }
        if (portParseError != null) {
            errors.add(portParseError);
        } else if (port < 1 || port > 65535) {
            errors.add("BREVO_SMTP_PORT hors plage (1-65535)");
        }
        if (login == null) {
            errors.add("BREVO_SMTP_LOGIN manquant");
        }
        if (key == null) {
            errors.add("BREVO_SMTP_KEY manquant");
        }
        if (senderEmail == null) {
            errors.add("BREVO_SENDER_EMAIL manquant");
        } else if (!isValidEmailAddress(senderEmail)) {
            errors.add("BREVO_SENDER_EMAIL invalide");
        }
        return List.copyOf(errors);
    }

    public boolean isConfigured() {
        return validate().isEmpty();
    }

    public static boolean isValidEmailAddress(String email) {
        if (email == null) return false;
        String trimmed = email.trim();
        if (trimmed.isEmpty() || trimmed.length() > 254 || !EMAIL_DOMAIN_PATTERN.matcher(trimmed).matches()) {
            return false;
        }
        try {
            InternetAddress addr = new InternetAddress(trimmed, true);
            addr.validate();
            return true;
        } catch (AddressException ex) {
            return false;
        }
    }

    public String getHost() { return host; }
    public int getPort() { return port; }
    public String getLogin() { return login; }
    public String getKey() { return key; }
    public String getSenderEmail() { return senderEmail; }
    public String getSenderName() { return senderName; }
    public boolean isStartTlsEnabled() { return startTlsEnabled; }
    public boolean isStartTlsRequired() { return startTlsRequired; }
    public int getConnectTimeoutMs() { return connectTimeoutMs; }
    public int getIoTimeoutMs() { return ioTimeoutMs; }

    @Override
    public String toString() {
        return "BrevoSmtpConfig{host='" + host + "', port=" + port + ", senderEmail='" + senderEmail + "', configured=" + isConfigured() + "}";
    }

    private static String trimOrNull(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }
}
