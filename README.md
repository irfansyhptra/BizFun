# BizFun (UMKM Crowdfunding & Collaboration Platform)

BizFun adalah platform pendanaan, kolaborasi, dan transparansi yang berfokus pada UMKM. Platform ini merupakan hasil migrasi dari FreshChain, membawa fitur-fitur pembiayaan dan manajemen proyek ke ekosistem bisnis yang lebih luas (kuliner, teknologi, jasa, dll).

## Requirements

- Node.js (LTS)
- MongoDB

## Setup

Copy environment:

```bash
cp .env.example .env
```

Install dependencies:

```bash
npm install
```

Run dev server:

```bash
npm run dev
```

## Database

Project memakai Mongoose + MongoDB.

- **Mongo connection**: `lib/mongodb/client.ts`
- **Business Model**: `lib/models/BusinessEntity.ts`
- **Campaign Model**: `lib/models/Campaign.ts`
- **User Model**: `lib/models/User.ts`

## API Endpoints

- **POST /api/auth/register/umkm**: Registrasi UMKM Owner
- **GET /api/businesses**: Mendapatkan daftar UMKM
- **GET /api/umkm/campaigns**: Mendapatkan daftar Campaign UMKM
- **GET /api/umkm/projects**: Mendapatkan daftar Project Bisnis

## Migration Tools

Alat migrasi disediakan untuk mengubah database lama FreshChain menjadi struktur baru BizFun.

- **Dry Run**: `npm run migrate:dry`
- **Execute**: `npm run migrate`
- **Rollback**: `npm run migrate:rollback`
