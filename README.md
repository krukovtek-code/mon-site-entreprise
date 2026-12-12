# KRUKOV TEK ANTSIRABE - Plateforme de Gestion Technique & Administrative

Application web full-stack pour la gestion des chantiers, la facturation, les devis, les ordres de mission, les rapports terrain, le pointage QR/GPS, la paie, la messagerie d'équipe en temps réel, les appels audio/vidéo WebRTC, la gestion documentaire (PDF / Word `.docx` / fichiers) et le partage WhatsApp.

## Architecture Technique

- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend** : Express 4, WebSocket (`ws`), Node.js
- **Base de données** : SQLite (`better-sqlite3` en mode WAL avec écritures atomiques) + schéma PostgreSQL prêt pour Supabase dans `supabase/schema.sql`
- **Authentification & Sécurité** :
  - Initialisation sécurisée du premier administrateur au premier lancement (`/api/auth/setup`)
  - Hachage des mots de passe avec `crypto.scrypt` et sel aléatoire par utilisateur
  - Sessions stockées en base avec cookie `HttpOnly` + jeton Bearer en mémoire
  - Contrôle d'accès par rôle (RBAC : `admin`, `secretariat`, `chef_equipe`, `technicien`, `ouvrier`)
  - Requêtes SQL paramétrées et en-têtes HTTP de sécurité
- **Temps réel & Communications** :
  - Synchronisation multi-appareils via WebSocket (`/ws`) pour le chat, les salons d'équipe/privés et les mises à jour de données
  - Appels audio/vidéo WebRTC pair-à-pair avec signalisation WebSocket, mode plein écran mobile et journal d'appels
- **Documents & WhatsApp** :
  - Génération et téléchargement direct de factures, devis, ordres de mission et rapports en **PDF** (`jspdf`) et **Word (`.docx`)** (`docx`)
  - Coffre documentaire centralisé (téléversement, téléchargement, partage de lien, suppression)
  - Génération de liens WhatsApp directs (`https://api.whatsapp.com/send`) avec messages pré-remplis, pièces jointes téléchargeables et envoi optionnel via Meta WhatsApp Cloud API

## Prérequis

- Node.js >= 20
- npm >= 10

## Installation Locale

```bash
git clone <url-du-depot>
cd <dossier-du-projet>
npm install
cp .env.example .env
```

Variables d'environnement disponibles dans `.env.example` :

| Variable | Description | Défaut |
| --- | --- | --- |
| `PORT` | Port du serveur HTTP et WebSocket | `3000` |
| `DB_PATH` | Chemin du fichier SQLite | `./data/krukov.db` |
| `UPLOADS_DIR` | Dossier de stockage des documents | `./uploads` |
| `SESSION_SECRET` | Secret de signature des sessions en production | Auto-généré en local |
| `WHATSAPP_CLOUD_TOKEN` | Jeton Meta Cloud API (optionnel) | Vide |
| `WHATSAPP_PHONE_NUMBER_ID` | ID du numéro WhatsApp Business (optionnel) | Vide |
| `SUPABASE_URL` | URL du projet Supabase (optionnel si SQLite utilisé) | Vide |
| `SUPABASE_ANON_KEY` | Clé publique Supabase (optionnel si SQLite utilisé) | Vide |

## Lancement & Commandes

```bash
# Développement (serveur Express + middleware Vite sur port 3000)
npm run dev

# Vérification TypeScript
npm run lint

# Build de production (frontend + serveur compilé dans dist/)
npm run build

# Démarrage en production
npm run start
```

Au premier démarrage sur une base vierge, l'écran d'accueil invite à créer le compte Administrateur principal.

## Déploiement (Hébergement Gratuit / Économique)

### Option 1 : Render / Railway / Fly.io (Tout-en-un Node + SQLite + WebSocket)

1. Connecter le dépôt GitHub.
2. Configurer la commande de build : `npm ci && npm run build`.
3. Configurer la commande de démarrage : `npm run start`.
4. Attacher un disque persistant pour `DB_PATH` et `UPLOADS_DIR`, et définir `SESSION_SECRET`.

### Option 2 : Vercel (Frontend) + Supabase (PostgreSQL)

1. Créer un projet sur [Supabase](https://supabase.com) et exécuter le script SQL `supabase/schema.sql` dans l'éditeur SQL Supabase.
2. Configurer `SUPABASE_URL` et `SUPABASE_ANON_KEY` dans les variables d'environnement de déploiement.
3. Déployer le serveur API/WebSocket sur un hébergeur Node persistant (Render/Railway) et le frontend Vite sur Vercel.

## Publication sur GitHub (Dépôt Privé)

Depuis votre poste ou avec GitHub CLI authentifié :

```bash
# Avec GitHub CLI (crée le dépôt privé et pousse la branche main)
gh auth login
gh repo create krukov-tek-antsirabe --private --source=. --remote=origin --push

# Ou manuellement après création du dépôt privé sur github.com
git remote add origin https://github.com/<votre-compte>/<votre-depot-prive>.git
git branch -M main
git push -u origin main
```

