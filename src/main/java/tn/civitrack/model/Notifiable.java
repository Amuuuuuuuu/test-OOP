package tn.civitrack.model;

import tn.civitrack.model.enums.CanalNotification;

public interface Notifiable {
    boolean accepteCanal(CanalNotification canal);
}
