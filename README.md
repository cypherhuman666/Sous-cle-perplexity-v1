# Sous Clé

Coffre local et chiffré pour les papiers, garanties, contrats, véhicules et budget d'un foyer.
**Aucune donnée n'est envoyée sur GitHub** : ce dépôt ne contient que le code de l'application. Vos données restent dans le navigateur de votre appareil, chiffrées (AES-256-GCM).

## Mettre en ligne (GitHub Pages)
1. Créez un dépôt public (par ex. `souscle`) et envoyez-y tout le contenu de ce dossier (glisser-déposer sur la page du dépôt).
2. Dépôt → **Settings** → **Pages** → Source : **Deploy from a branch** → branche `main`, dossier `/ (root)` → **Save**.
3. Après une minute : `https://VOTRE-PSEUDO.github.io/souscle/`
4. Sur le téléphone : ouvrir l'adresse dans Chrome (ou Safari) → menu → **Installer l'application / Sur l'écran d'accueil**.

## Mise à jour depuis une ancienne version
Avant d'envoyer les nouveaux fichiers, **supprimez les anciens fichiers du dépôt** (sauf `.git`), pour éviter de mélanger deux versions. Sur le téléphone : fermez l'application, rouvrez-la deux fois ; le numéro de version s'affiche en bas de l'écran de déverrouillage. Si l'ancienne version persiste : réglages du navigateur → données du site → « Effacer le cache » (ne supprimez pas les données du site, elles contiennent votre coffre).

## Actualiser l'application
Dans l'app : écran de déverrouillage, Réglages ou Aide → **🔄 Actualiser l'application**. Si l'app ne s'ouvre plus : ouvrez `.../refresh.html`. Dans tous les cas, vos données ne sont pas touchées.

## Bon à savoir
- Le site est public, mais il ne contient aucune donnée : chacun a son propre coffre local, sur son appareil.
- Pas de compte, pas de synchronisation : **faites régulièrement une sauvegarde** (Plus → Réglages → Exporter) et gardez-la hors du dépôt.
- Moteurs OCR / lecture PDF : Plus → Réglages → Moteurs locaux → Installer (téléchargement unique depuis cdn.jsdelivr.net).
- Mise à jour : remplacez les fichiers du dépôt ; l'application se met à jour à la prochaine ouverture (fermez et rouvrez-la).
- Tester sur ordinateur : `python3 tools/serve.py 8080`.

## Sécurité
GitHub Pages ne permet pas d'ajouter des en-têtes HTTP : la politique de sécurité (CSP) est donc placée dans chaque page, et l'application se bloque si elle est affichée dans une iframe.
