# Arvico Backend

Backend API server untuk aplikasi Arvico Apps.

## Stack

- Node.js + TypeScript
- Express
- CORS

## Development

```bash
npm install
npm run dev
```

Server berjalan di: `http://localhost:3001`

## Endpoints

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/health` | Health check — verifikasi server berjalan |

## Environment Variables

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `PORT` | `3001` | Port server |

## Build

```bash
npm run build   # Compile TypeScript → dist/
npm start       # Jalankan production build
```
