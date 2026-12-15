package tn.civitrack.service;

@FunctionalInterface
public interface MailSender {
    EmailDeliveryResult send(EmailMessage message);
}
