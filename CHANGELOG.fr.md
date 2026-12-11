## 0.3.1 · 2026-12-11

- Mêmes fonctions, construite avec l’API publiée pour toutes les extensions (1.32.0) plutôt que celle du dépôt de Squadron.

## 0.3.0 · 2026-12-09

- Suit la langue de Squadron (Réglages › Préférences) partout, y compris dans les tickets Jira que relecture_dette écrit avant toute ouverture du panneau, et change dès que vous la modifiez.
- Nécessite Squadron 0.86.0 ou plus récent.

## 0.2.0 · 2026-12-09

- Le panneau suit le design de Squadron : la dette et les allers-retours sur une seule page dense, le projet Jira et l’étiquette derrière Modifier, des états vide, chargement et erreur, et des raccourcis clavier (/ J K X ↵ R M Échap).
- Dette : Ouverts, Fermés et Tous avec leur nombre, un filtre, le tri par colonne et la PR de chaque ticket.
- Sélectionnez des tickets de dette, puis Demander à l’agent de corriger met la demande dans votre message à l’agent.
- Allers-retours : Toutes ensemble ou Avant / après, une synthèse avec la médiane, la moyenne dessous et l’évolution, et l’export CSV de la mesure.
- Ajouter un compte Jira et Ajouter un compte Bitbucket ouvrent le formulaire du compte depuis le panneau.
- relecture_dette relie le ticket au fil de relecture d’où vient la remarque, et propose une réponse à poster sur le fil.
- Pré-relire ma branche applique le prompt de relecture réglé dans Squadron pour le projet, celui de sa relecture des PR.
- Le panneau parle la langue de Squadron à partir de Squadron 0.86, celle du système avant ; les textes envoyés à l’agent restent en anglais.
- Nécessite Squadron 0.75.0 ou plus récent.

## 0.1.0 · 2026-12-01

- Première version : l’outil relecture_dette permet à un agent d’accepter une remarque de relecture comme dette, avec un ticket Jira portant l’étiquette de dette du projet et le lien de la PR.
- Onglet Dette du projet : les tickets de dette du projet, ouverts d’abord, avec statut, âge et lien, et les compteurs ouverts, fermés et créés ce mois.
- Onglet Allers-retours : délai jusqu’au merge, commentaires de relecture et tours des dernières PR mergées sur Bitbucket, en médiane et en moyenne, avant et après une date.
- Pré-relire ma branche, dans le menu d’un agent : l’agent relit votre branche avec les règles de relecture de l’équipe avant que vous ouvriez la PR, sans rien publier.
