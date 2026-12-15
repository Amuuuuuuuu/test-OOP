# CiviTrack — Audit de compilation et rendu UML V15

Date : 12 décembre 2026
Branche : `civitrack-architecture-audit-v11`

## 1. Sources candidates contrôlées

- `CiviTrack_Architecture_V1.puml`
- `CiviTrack_Diagramme_Classes_V13.puml`
- `CiviTrack_Use_Case_Diagramme_General_V12.puml`
- `CiviTrack_Control_Flow_V11.puml` (3 blocs PlantUML, avec pages de séquence)

Le contrôle a été exécuté sur GitHub Actions avec PlantUML 1.2026.10, Java Temurin 21 et Graphviz 14.1.2.

## 2. Défaut de syntaxe corrigé

### V15-C01 — Bloc de contraintes non terminé dans le Class Diagram

Le contrôle initial a isolé une erreur dans `CiviTrack_Diagramme_Classes_V13.puml`, à la ligne 308 : le bloc `note` contenant les contraintes métier était ouvert comme une note textuelle, mais n'était pas correctement terminé.

Correction :
- conversion en bloc explicite `note as N_Contraintes` ;
- contenu des contraintes conservé ;
- fermeture explicite par `end note`.

Aucune règle métier, association, multiplicité, classe ou méthode n'a été modifiée par cette correction.

## 3. Résultat de compilation

Sur l'exécution GitHub Actions associée au commit `2b12f5a80d94915c52984c701f36b0cae6c0956d` :

| Source | Résultat `-checkonly` |
|---|---|
| Architecture V1 | PASS |
| Class Diagram V13 | PASS |
| Use Case V12 | PASS |
| Control Flow V11 | PASS |

L'export SVG a également abouti. Le contrôle de sortie vérifie 10 fichiers SVG : trois diagrammes autonomes et sept pages SVG produites par le Control Flow (en tenant compte des découpages de pages).

Exécution réussie : https://github.com/Amuuuuuuuu/OOP-Project/actions/runs/48962965353

## 4. Inspection visuelle

Les SVG générés ont été récupérés et inspectés.

- Architecture : rendu complet ; les trois couches et les systèmes externes restent identifiables.
- Use Case : rendu complet ; diagramme général dense en raison du nombre de cas d'utilisation et de relations. La lecture détaillée nécessite un zoom.
- Class Diagram : rendu complet ; les packages et classes sont présents. Les relations inter-packages produisent plusieurs connecteurs longs, ce qui rend la vue d'ensemble dense.
- Control Flow : les pages de séquence sont générées ; les principaux fragments, acteurs et notes sont présents dans les rendus.

Deux variantes de disposition du Class Diagram ont été testées (orientation haut-vers-bas et connecteurs polyline). Elles produisaient davantage d'étalement ou de croisements. La disposition gauche-vers-droite avec connecteurs orthogonaux a donc été conservée. Cette décision ne modifie pas le modèle métier.

Aucun élément tronqué ou erreur de rendu n'a été constaté dans l'inspection effectuée. La densité des diagrammes généraux reste une limite de lisibilité à prendre en compte lors de leur consultation à l'écran ou à l'impression.

## 5. État de la validation

- Compilation PlantUML : réussie sur les quatre sources candidates lors du run cité.
- Export SVG : réussi, 10 fichiers produits et archivés comme artifact GitHub Actions.
- Inspection visuelle : effectuée sur les rendus récupérés.
- Audit de cohérence métier et transversal : les décisions consignées dans les rapports V11 à V14 restent applicables.
- Implémentation Java : non commencée, conformément à l'étape actuelle du projet.

Le run cité valide les sources métier avec la disposition gauche-vers-droite et les connecteurs orthogonaux. Les essais de disposition ultérieurs ont été expérimentaux ; la branche a été restaurée à cette disposition validée. Un run sur le commit final confirme la compilation et le rendu.

## 6. Livrables

Les quatre fichiers UML candidats restent ceux listés à la section 1. Les versions antérieures et les rapports V11 à V14 sont conservés pour traçabilité. Le présent rapport V15 documente le défaut de syntaxe, sa correction, la compilation et le rendu.

Le PR #3 reste ouvert. Aucun merge vers `main` n'est effectué dans le cadre de cet audit.
