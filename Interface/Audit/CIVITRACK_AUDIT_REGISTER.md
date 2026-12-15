# CiviTrack – Audit Register

**Repository:** `Amuuuuuuuu/OOP-Project`  
**Branch:** `interface/html`  
**Scope:** Frontend interface audit only. Backend files and business implementation are out of scope.  
**Workflow:** Complete the design screens first. Record findings as they are discovered; defer all code corrections until the design phase is complete.

## Current phase

- **Design phase:** In progress
- **Correction phase:** Not started
- **Rule:** Findings listed here are documentation only. Do not modify the audited screen to resolve them until the user explicitly starts the correction phase.
- **Visual validation:** Must be confirmed by the user in Stitch at the six agreed viewport sizes before a screen is marked visually approved.

## Agent Dashboard – Open findings

**File:** `Interface/civitrack_tableau_de_bord_agent.html`  
**Audited branch:** `interface/html`  
**Audited file blob SHA:** `85b70dd3b2c17f20d6669ea0457c290240551677`  
**Status:** Findings recorded; no code changes made.

| ID | Priority | Finding | Required correction / verification | Status |
|---|---|---|---|---|
| AD-01 | High | The dashboard uses simplified statuses such as `Nouveau`, `En cours`, `Résolu`, and `Rejeté`, which do not represent the complete agreed CiviTrack report lifecycle. | Align status badges, filters, and charts with the established statuses: `EN_ATTENTE_VALIDATION`, `VALIDE`, `AFFECTE`, `INTERVENTION_PROGRAMMEE`, `EN_COURS_INTERVENTION`, `RESOLU`, `REJETE`, and `DOUBLON`. Do not invent transitions. | Open |
| AD-02 | High | The work queue / KPI presentation does not clearly distinguish reports awaiting Administrator validation from validated reports that can be handled by an Agent. | Make the Agent's permitted workload explicit. The Agent must not validate or reject reports; those permissions belong to the Administrator. | Open |
| AD-03 | Medium | KPI and chart scope may represent service-wide statistics rather than the current Agent's own workload. | Verify KPI definitions against the agreed Agent responsibilities. Avoid implying global or real-time statistics. Keep demo data explicitly fictional. | Open |
| AD-04 | Medium | Upcoming interventions are not clearly represented with their scheduled date/time; assignment information alone is insufficient. | Add or clarify an Upcoming Interventions area using only the scheduling information and intervention states supported by the project requirements. | Open |
| AD-05 | Medium | The sample Service Voirie data includes categories whose service mapping has not been confirmed. | Verify category-to-service mapping against the project specification before treating the examples as valid service-owned reports. Do not assume every category belongs to Voirie. | Open |
| AD-06 | Medium | Shared profile/notification menu accessibility semantics need refinement: the profile menu does not close when keyboard focus leaves via Tab, and the notification panel's `aria-haspopup="true"` semantics do not clearly match its panel behavior. | Ensure profile menu keyboard dismissal/focus behavior is coherent. Use ARIA semantics appropriate to the actual notification panel rather than implying an ARIA menu if it is not one. | Open |

## Audit observations – Agent Dashboard

The following checks were observed in the audited source and are not currently recorded as defects:

- No duplicate HTML IDs were found.
- Search, filters, and pagination are implemented.
- Mobile uses compact report cards instead of forcing the desktop table layout.
- Mobile navigation drawer includes Escape handling, focus trapping, and focus restoration.
- No `fetch`, `XMLHttpRequest`, local storage, session storage, or cookie persistence was found.
- Demo data and prototype-only behavior are identified.
- The interface distinguishes completed field intervention from the report's `RESOLU` status in its KPI wording. This must remain true after future corrections.
- No backend files were modified.

## Correction-phase checklist

When the user explicitly starts the correction phase:

1. Re-open each affected file from the latest `interface/html` branch.
2. Resolve findings without changing backend scope or inventing business rules.
3. Verify each change against the agreed project requirements.
4. Re-fetch the file and inspect the commit diff.
5. Ask the user to visually validate the updated screen in Stitch at:
   - 1440×900
   - 1024×768
   - 900×800
   - 768×900
   - 390×844
   - 360×800
6. Mark a finding resolved only after code verification; mark visual approval only after the user's confirmation.

---

*This register is a working record. Open findings are intentionally deferred while the design phase continues.*
