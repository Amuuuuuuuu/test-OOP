package tn.civitrack.model;

import tn.civitrack.model.enums.CanalNotification;

public class Citoyen extends Utilisateur {
    private String adresse;
    private int points;
    private double rayonNotification = 2.0;
    private boolean notificationsInApp = true;
    private boolean notificationsEmail = false;
    private boolean notificationsSMS = false;

    public String getAdresse() { return adresse; }
    public void setAdresse(String adresse) { this.adresse = adresse; }

    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = Math.max(0, points); }

    public double getRayonNotification() { return rayonNotification; }
    public void modifierRayonNotification(double rayon) {
        if (rayon < 0) throw new IllegalArgumentException("Le rayon doit être >= 0");
        this.rayonNotification = rayon;
    }

    public boolean isNotificationsInApp() { return notificationsInApp; }
    public void setNotificationsInApp(boolean notificationsInApp) { this.notificationsInApp = notificationsInApp; }

    public boolean isNotificationsEmail() { return notificationsEmail; }
    public void setNotificationsEmail(boolean notificationsEmail) { this.notificationsEmail = notificationsEmail; }

    public boolean isNotificationsSMS() { return notificationsSMS; }
    public void setNotificationsSMS(boolean notificationsSMS) { this.notificationsSMS = notificationsSMS; }

    public void modifierPreferences(boolean inApp, boolean email, boolean sms, double rayon) {
        modifierRayonNotification(rayon);
        this.notificationsInApp = inApp;
        this.notificationsEmail = email;
        this.notificationsSMS = sms;
    }

    @Override
    public boolean accepteCanal(CanalNotification canal) {
        return switch (canal) {
            case APPLICATION -> notificationsInApp;
            case EMAIL -> notificationsEmail;
            case SMS -> notificationsSMS;
        };
    }

    @Override
    public String getRole() {
        return "CITOYEN";
    }
}
