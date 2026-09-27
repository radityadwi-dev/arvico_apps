# Arvico Apps

Aplikasi Stock Control & Manufacturing Management (Arvico App).

## Struktur Project

```text
arvico_apps/
├── frontend/             # Vue 3 + Quasar + Pinia + TypeScript SPA
│   ├── src/
│   │   ├── pages/        # Dashboard, Products, Transactions, Reports, Production/PO, etc.
│   │   ├── stores/       # Pinia stores (inventory, production)
│   │   ├── services/     # API helper client
│   │   └── ...
│   └── package.json
│
├── backend/              # Node.js + Express + TypeScript API server
│   ├── src/              # Server source code (/health endpoint)
│   └── package.json
│
└── README.md
```

## Memulai Project

### Frontend

```bash
cd frontend
npm install
npm run dev        # Menjalankan Quasar Dev Server (http://localhost:9000)
npm run typecheck  # TypeScript type checking
npm run lint:check # ESLint & Prettier check
npm run build      # Production build SPA
```

### Backend

```bash
cd backend
npm install
npm run dev        # Menjalankan Express Dev Server (http://localhost:3001)
npm run build      # Compile TypeScript → dist/
npm start          # Jalankan server dari dist/
```

Endpoint Health Check: `GET http://localhost:3001/health`
