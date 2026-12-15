package tn.civitrack.service;

public record EmailMessage(
    String toEmail,
    String toName,
    String subject,
    String textBody,
    String htmlBody
) {
    public EmailMessage(String toEmail, String subject, String textBody) {
        this(toEmail, null, subject, textBody, null);
    }
}
