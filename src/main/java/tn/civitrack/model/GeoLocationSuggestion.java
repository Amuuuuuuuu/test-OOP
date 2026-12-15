package tn.civitrack.model;

public record GeoLocationSuggestion(
    String formatted,
    String addressLine1,
    String street,
    String city,
    String postcode,
    String country,
    double latitude,
    double longitude,
    Double confidence,
    Long suggestedZoneId,
    String suggestedZoneName
) {}
