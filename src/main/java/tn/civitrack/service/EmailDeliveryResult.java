package tn.civitrack.service;

public record EmailDeliveryResult(
    Status status,
    String errorCode,
    String safeMessage
) {
    public enum Status {
        SENT,
        FAILED,
        SKIPPED
    }

    public static EmailDeliveryResult sent() {
        return new EmailDeliveryResult(Status.SENT, null, "E-mail envoyé");
    }

    public static EmailDeliveryResult skipped(String code, String safeMessage) {
        return new EmailDeliveryResult(Status.SKIPPED, code, safeMessage);
    }

    public static EmailDeliveryResult failed(String code, String safeMessage) {
        return new EmailDeliveryResult(Status.FAILED, code, safeMessage);
    }

    public boolean isSent() {
        return status == Status.SENT;
    }
    public String errorSummary() {
        return safeMessage;
    }
}
