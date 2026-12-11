# Besoin de stock

Dépose le stock CEGID (.xlsx ou .csv) et les navettes (bons de préparation PDF).

- Le tableau affiche les références sous le seuil (`Stock d'alerte > 0` et `Q. disponible < Stock d'alerte`, comme la
  feuille BESOIN) **et toutes celles qui figurent dans une navette**, même sans besoin.
- Par défaut, les lignes suivent l'ordre des PDF (navettes dans l'ordre de dépôt, de haut en bas ; colonne `#`), puis les
  références en besoin absentes des navettes. Une référence présente sur plusieurs lignes se place à sa 1re apparition.
  Un clic sur un en-tête change le tri, un clic sur `#` revient à l'ordre des PDF.
- Trois statuts, filtrables : *Encore en besoin* (après navettes), *Couvert par les navettes*, *Pas de besoin*
  (dans une navette mais pas sous le seuil).
- `Quantité nécessaire = Seuil mini − Dispo − Attendu navettes`.
- Le détail de chaque ligne de navette est affiché (fichier, page, quantité) ; rien n'est masqué. Une référence
  présente sur plusieurs lignes est signalée « plusieurs lignes » et ses quantités sont additionnées pour le calcul.
- Tout tourne dans le navigateur : aucun fichier n'est envoyé nulle part.

## Onglet « Formulaire Consommables » (`/consommables`)

Version numérique du formulaire papier de commande de consommables (Graveson).

- Saisie des quantités depuis un téléphone ou un PC (boutons + / −) avec choix de l'unité sur chaque ligne (Carton, Rouleau, Palette…) sans passer par la modification du formulaire ; enregistrement automatique, l'ordinateur se met à jour tout seul (toutes les ~4 s).
- **Imprimer / PDF** : mise en page A4 façon formulaire papier (logo, date, destinataire, signataire). Par défaut seuls les produits demandés sont imprimés ; case à cocher pour tout imprimer. Choisir « Enregistrer au format PDF » dans la fenêtre d'impression.
- **Modifier le formulaire** : ajouter / supprimer / renommer / réordonner produits et sections, changer les photos, modifier l'en-tête.
- **Remise à zéro** des quantités après envoi.
- Les données (formulaire + quantités) sont stockées dans une base **Neon** ; l'onglet Besoin de stock n'en dépend pas.

### Configuration Neon

1. Sur neon.tech : ouvrir le projet, *Connect*, copier la chaîne de connexion.
2. Vercel, *Settings → Environment Variables* : `DATABASE_URL` = cette chaîne (Production + Preview), puis redéployer.
3. En local : copier `.env.example` en `.env.local` avec la même valeur.

Les tables (`conso_meta`, `conso_quantites`) se créent toutes seules au premier appel. Tant que personne n'a enregistré de modification, le formulaire affiché est celui du PDF d'origine (`lib/consommables.ts`, photos dans `public/consommables/`).

## Lancer en local

```bash
npm install
npm run dev      # http://localhost:3000
```

## Déployer (GitHub + Vercel)

1. Pousse le dossier sur un dépôt GitHub.
2. Sur vercel.com : *Add New… → Project*, choisis le dépôt. Next.js est détecté tout seul, aucune variable d'environnement.
3. *Deploy*. Chaque `git push` redéploie.

## Fichiers utiles

- `lib/navette.ts` : lecture d'un bon de préparation ABCD par positions (colonne « Code » à gauche, colonne « Qté à livr. »).
  Si un autre modèle de bon apparaît, c'est ici qu'on ajuste.
- `lib/stock.ts` : lecture du stock. Détecte les colonnes par leur nom (Article, Libellé, Q. disponible,
  Q. réservée, Stock d'alerte, Neg) ; xlsx : onglet `STOCK` en priorité, sinon le premier onglet avec une colonne « Article ».
  CSV : séparateur `;`, encodage UTF-8 ou CP850 (`lib/cp850.ts`).
- `lib/besoin.ts` : calcul du besoin.
- `public/pdf.worker.min.mjs` : worker pdfjs, recopié à chaque `npm install` (`scripts/copy-worker.mjs`).
- `npm run test:pdf -- fichier.pdf` : affiche les lignes lues dans une navette.

Limites : PDF texte uniquement (pas de scan) ; le calcul suppose que le stock déposé est celui du dépôt qui reçoit les navettes.
