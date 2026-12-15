package tn.civitrack.service;

import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.Authenticator;
import jakarta.mail.Message;
import jakarta.mail.MessagingException;
import jakarta.mail.PasswordAuthentication;
import jakarta.mail.SendFailedException;
import jakarta.mail.Session;
import jakarta.mail.Transport;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeBodyPart;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeMultipart;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Properties;
import tn.civitrack.config.BrevoSmtpConfig;

/**
 * Transactional email sender using Brevo SMTP (STARTTLS on port 587).
 * Never logs SMTP credentials, passwords, or email body content.
 */
public class BrevoSmtpMailSender implements MailSender {
    private static final System.Logger LOG = System.getLogger(BrevoSmtpMailSender.class.getName());
    private final BrevoSmtpConfig config;

    public BrevoSmtpMailSender(BrevoSmtpConfig config) {
        this.config = config;
    }

    @Override
    public EmailDeliveryResult send(EmailMessage message) {
        if (message == null || !BrevoSmtpConfig.isValidEmailAddress(message.toEmail())) {
            return EmailDeliveryResult.skipped("INVALID_RECIPIENT", "Adresse e-mail destinataire invalide");
        }
        if (config == null) {
            return EmailDeliveryResult.skipped("SMTP_NOT_CONFIGURED", "Configuration SMTP absente");
        }
        List<String> configErrors = config.validate();
        if (!configErrors.isEmpty()) {
            LOG.log(System.Logger.Level.DEBUG, "Brevo SMTP non configuré : {0}", String.join(", ", configErrors));
            return EmailDeliveryResult.skipped("SMTP_NOT_CONFIGURED", String.join("; ", configErrors));
        }

        try {
            Session session = buildSession();
            MimeMessage mime = new MimeMessage(session);
            mime.setFrom(buildFromAddress());
            mime.setRecipient(Message.RecipientType.TO, buildToAddress(message));
            mime.setSubject(message.subject() != null ? message.subject() : "Notification CiviTrack", StandardCharsets.UTF_8.name());

            if (message.htmlBody() != null && !message.htmlBody().isBlank()) {
                MimeMultipart multipart = new MimeMultipart("alternative");
                MimeBodyPart textPart = new MimeBodyPart();
                textPart.setText(message.textBody() != null ? message.textBody() : "", StandardCharsets.UTF_8.name());
                MimeBodyPart htmlPart = new MimeBodyPart();
                htmlPart.setContent(message.htmlBody(), "text/html; charset=UTF-8");
                multipart.addBodyPart(textPart);
                multipart.addBodyPart(htmlPart);
                mime.setContent(multipart);
            } else {
                mime.setText(message.textBody() != null ? message.textBody() : "", StandardCharsets.UTF_8.name());
            }

            Transport.send(mime);
            LOG.log(System.Logger.Level.INFO, "E-mail transactionnel envoyé à {0}", maskEmail(message.toEmail()));
            return EmailDeliveryResult.sent();
        } catch (AuthenticationFailedException afe) {
            LOG.log(System.Logger.Level.WARNING, "Échec authentification SMTP Brevo pour {0}", maskEmail(message.toEmail()));
            return EmailDeliveryResult.failed("SMTP_AUTH_FAILED", "Échec d'authentification SMTP");
        } catch (SendFailedException sfe) {
            LOG.log(System.Logger.Level.WARNING, "Échec envoi SMTP vers {0} ({1})", maskEmail(message.toEmail()), sfe.getClass().getSimpleName());
            return EmailDeliveryResult.failed("SMTP_SEND_FAILED", "Destinataire ou envoi rejeté par le serveur SMTP");
        } catch (MessagingException | UnsupportedEncodingException ex) {
            String safeSummary = sanitizeError(ex.getMessage());
            LOG.log(System.Logger.Level.WARNING, "Erreur transport SMTP vers {0} : {1}", maskEmail(message.toEmail()), safeSummary);
            return EmailDeliveryResult.failed("SMTP_TRANSPORT_ERROR", safeSummary);
        } catch (RuntimeException ex) {
            String safeSummary = sanitizeError(ex.getMessage());
            LOG.log(System.Logger.Level.WARNING, "Erreur inattendue lors de l'envoi SMTP vers {0} : {1}", maskEmail(message.toEmail()), safeSummary);
            return EmailDeliveryResult.failed("SMTP_UNEXPECTED_ERROR", safeSummary);
        }
    }

    private Session buildSession() {
        Properties props = new Properties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.host", config.getHost());
        props.put("mail.smtp.port", String.valueOf(config.getPort()));
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", String.valueOf(config.isStartTlsEnabled()));
        props.put("mail.smtp.starttls.required", String.valueOf(config.isStartTlsRequired()));
        props.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");
        props.put("mail.smtp.connectiontimeout", String.valueOf(config.getConnectTimeoutMs()));
        props.put("mail.smtp.timeout", String.valueOf(config.getIoTimeoutMs()));
        props.put("mail.smtp.writetimeout", String.valueOf(config.getIoTimeoutMs()));
        props.put("mail.smtp.quitwait", "false");

        return Session.getInstance(props, new Authenticator() {
            @Override
            protected PasswordAuthentication getPasswordAuthentication() {
                return new PasswordAuthentication(config.getLogin(), config.getKey());
            }
        });
    }

    private InternetAddress buildFromAddress() throws UnsupportedEncodingException, MessagingException {
        InternetAddress addr = new InternetAddress(config.getSenderEmail(), config.getSenderName(), StandardCharsets.UTF_8.name());
        addr.validate();
        return addr;
    }

    private InternetAddress buildToAddress(EmailMessage message) throws UnsupportedEncodingException, MessagingException {
        if (message.toName() != null && !message.toName().isBlank()) {
            InternetAddress addr = new InternetAddress(message.toEmail().trim(), message.toName().trim(), StandardCharsets.UTF_8.name());
            addr.validate();
            return addr;
        }
        InternetAddress addr = new InternetAddress(message.toEmail().trim(), true);
        addr.validate();
        return addr;
    }

    private String sanitizeError(String raw) {
        if (raw == null || raw.isBlank()) {
            return "Serveur SMTP indisponible";
        }
        String sanitized = raw.replace('\r', ' ').replace('\n', ' ').trim();
        if (config.getKey() != null && !config.getKey().isBlank()) {
            sanitized = sanitized.replace(config.getKey(), "[REDACTED]");
        }
        if (config.getLogin() != null && !config.getLogin().isBlank()) {
            sanitized = sanitized.replace(config.getLogin(), "[REDACTED]");
        }
        return sanitized.length() > 160 ? sanitized.substring(0, 160) : sanitized;
    }

    public static String maskEmail(String email) {
        if (email == null) return "inconnu";
        int at = email.indexOf('@');
        if (at <= 1) return "***" + (at >= 0 ? email.substring(at) : "");
        return email.charAt(0) + "***" + email.substring(at);
    }
}
