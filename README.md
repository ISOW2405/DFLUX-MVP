# DFlux — Hub de synchronisation SaaS (Modèle Pivot)

Plateforme iPaaS / ETL simplifiée orientée **PME** qui connecte boutiques e-commerce, CRM, outils comptables et ERP (**Sage 100c**, PrestaShop, WooCommerce, Dolibarr, Pennylane, Indy, Odoo, Cegid, Dynamics, Airtable, Google Sheets, Grist) via un **Modèle Pivot** unique (`Customer`, `Product`, `Order`).

## Architecture
- **Stack** : Next.js (App Router, TypeScript), Tailwind CSS, Zod, Prisma (PostgreSQL).
- **Design Pattern** : Canonical Data Model (`src/core/pivot-schema.ts`) + Adapter Pattern (`src/core/connector.interface.ts`).
- **Sécurité** : Chiffrement des identifiants connecteurs au repos en AES-256-GCM (`src/core/crypto.ts`).

## Structure du projet
```text
/prisma
  schema.prisma              # Modèles ConnectorConnection, SyncRule, SyncRun, SyncLog
/src
  /core
    pivot-schema.ts          # Schémas Zod universels (Customer, Product, Order)
    connector.interface.ts   # Interface commune ConnectorAdapter
    engine.ts                # Moteur ETL (Extract -> Validate -> Load -> Log)
    crypto.ts                # Chiffrement AES-256-GCM
  /connectors
    /mock-demo               # Connecteur de démonstration
    /sage100-ppi             # Connecteur Sage 100c (Webservices 100 PPI)
    registry.ts              # Instanciation dynamique des adaptateurs
  /lib
    prisma.ts                # Singleton PrismaClient
  /components
    hub-dashboard.tsx        # Interface client orientée PME (Vert Forêt / Menthe Douce)
  /app
    layout.tsx
    globals.css
    page.tsx
    /api/sync/run/route.ts   # Route POST d'exécution d'une règle
```

## Démarrage rapide
1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL` + `HUB_ENCRYPTION_KEY`.
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Appliquer le schéma Prisma :
   ```bash
   npx prisma migrate dev --name init_dflux
   npx prisma generate
   ```
4. Lancer le serveur de développement :
   ```bash
   npm run dev
   ```

## Déploiement sur GitHub & Vercel
1. Créez un dépôt privé sur GitHub.
2. Déposez ce dossier :
   ```bash
   git init
   git add .
   git commit -m "Initial commit - DFlux MVP"
   git branch -M main
   git remote add origin https://github.com/VOTRE-COMPTE/dflux.git
   git push -u origin main
   ```
3. Importez le dépôt dans **Vercel** et ajoutez `DATABASE_URL` et `HUB_ENCRYPTION_KEY` dans les variables d'environnement.
