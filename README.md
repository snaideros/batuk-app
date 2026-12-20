# Batuk App — Écosystème de Partitions Rythmiques (Batucada)

Cet espace contient les **2 composants découplés** définis dans la spécification produit & technique :

1. **`batuk-partitions/`** — Dépôt B : données JSON (`/data/catalog.json` + `/data/songs/*.json`), site public **lecture seule** mobile-first déployé sur **Netlify**, et **Netlify Function** relais sécurisée (`POST /api/publish`).
2. **`batuk-app-desktop/`** — Dépôt A : application bureau **Tauri v2 + React/TypeScript** pour les arrangeurs non informaticiens (édition visuelle « peindre au clic », sauvegarde hors-ligne, prévisualisation/PDF A4, publication sans Git/GitHub, workflow GitHub Actions multi-plateforme).

Les deux dossiers sont **100 % autonomes** : chacun possède son propre `package.json`, son moteur de rendu SVG/CSS (`src/shared/` + `src/renderer/`) et peut être poussé tel quel dans deux dépôts GitHub distincts.

En développement local dans ce workspace, utilisez `node scripts/sync-shared.mjs` après modification du moteur de rendu dans `batuk-partitions/` pour répercuter les changements vers `batuk-app-desktop/`.

---

## Démarrage rapide

### 1. Site public & relais (`batuk-partitions`)
```bash
cd batuk-partitions
npm install
npm run validate:data   # Vérifie catalog.json et tous les morceaux
npm run test:relay      # Exécute les tests unitaires du relais publish.ts
npm run dev             # Lance le site lecture seule en local
npm run build           # Compile le site statique + copie /data/ dans dist/
```

**Déploiement Netlify :**
1. Connectez le dépôt `batuk-partitions` à Netlify (les réglages `build`, `publish` et `functions` sont déjà dans `netlify.toml`).
2. Ajoutez les variables d'environnement secrètes listées dans `batuk-partitions/.env.example` :
   - `TEAM_EDIT_PASSWORD`
   - `GITHUB_TOKEN` (Fine-grained PAT limité à `Contents: Read and write` sur ce seul dépôt)
   - `GITHUB_OWNER`
   - `GITHUB_REPO`
   - `GITHUB_BRANCH` (`main`)

Liens directs partageables (ex. WhatsApp) :
- `https://<votre-site>.netlify.app/?song=samba-maracatu`
- `https://<votre-site>.netlify.app/?song=samba-maracatu&instrument=caixa`

---

### 2. Application bureau (`batuk-app-desktop`)
```bash
cd batuk-app-desktop
npm install
npm run dev             # Lance l'éditeur dans le navigateur (localhost:1420)
npm run build           # Vérifie TypeScript et compile le frontend
```

**Build des installateurs Tauri v2 (`.msi`, `.exe`, `.dmg`, `.AppImage`, `.deb`) :**
- Prérequis local : **Rust >= 1.77.2** (`rustup update stable`) + prérequis système Tauri v2.
- Générez les icônes dans `src-tauri/icons/` via `npx tauri icon <votre-logo.png>`.
- Générez la clé de signature `tauri-plugin-updater` (`npx tauri signer generate`) puis renseignez :
  - `pubkey` et `endpoints` dans `src-tauri/tauri.conf.json`
  - les secrets GitHub `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
- Poussez un tag `v1.0.0` : le workflow `.github/workflows/release.yml` compilera et publiera automatiquement les installateurs multi-plateformes.

---

## Validation des données
- Schémas JSON formels : `batuk-partitions/data/schema/song.schema.json` et `catalog.schema.json`.
- Morceaux d'exemple inclus : `samba-maracatu.json` (*Maracatu*, 100 BPM) et `samba-enredo.json` (*Samba Enredo*, 122 BPM).
