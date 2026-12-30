# AI Lens

An AI-assisted luxury resale listing tool. This repository currently contains the project foundation for the MVP.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- Docker Engine and Docker Compose

## Local development

1. Copy the example environment file:

   ```bash
   cp .env.example .env
   ```

2. Start PostgreSQL:

   ```bash
   docker compose up -d db
   ```

3. Install dependencies and initialize Prisma:

   ```bash
   npm install
   npm run db:generate
   npm run db:migrate -- --name init
   ```

4. Start the API and frontend:

   ```bash
   npm run dev
   ```

   Open <http://localhost:5173>. The page reports whether the frontend can reach the API. The API health endpoint is <http://localhost:3001/api/health>.

## Useful commands

```bash
npm run build       # Build API and frontend
npm run db:studio   # Open Prisma Studio
docker compose down # Stop PostgreSQL (keeps its named volume)
```

To remove the local database and all its data, run `docker compose down -v`.

## Environment

See `.env.example` for the available variables. `GEMINI_API_KEY` is not needed for the current foundation; AI analysis will be added in a later milestone. Never commit a real `.env` file or API credentials.
