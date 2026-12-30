# AI Lens

An AI-assisted luxury resale listing tool. The MVP supports local image upload, Gemini-powered product analysis, and saved listing drafts.

## Requirements

- Node.js 22+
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

4. Add a Gemini API key to `.env` on the backend machine:

   ```dotenv
   GEMINI_API_KEY="your-key"
   ```

   The key is read only by the API and must never be added to frontend variables or committed.

5. Start the API and frontend:

   ```bash
   npm run dev
   ```

   Open <http://localhost:5173>. The create page supports JPEG, PNG, and WebP images up to 5 MB, with a preview and replace/remove controls. Files are checked in the browser and validated again by the API before being stored locally.

   Use the sample illustrations in `apps/web/public/demo/` to try the complete flow without a real product photo or Gemini usage. Selecting a sample uploads it locally and loads a matching prewritten analysis; saving, listing, opening, and deleting the draft still use the real API and database. The illustrations are synthetic and not real items.

    - `POST /api/uploads` accepts one multipart field containing the image and returns its temporary `imagePath` and `imageUrl`.
    - `DELETE /api/uploads/:filename` removes a temporary upload.
    - `POST /api/ai/analyze` accepts `{ "imagePath": "temp/<uploaded-filename>" }` and returns validated product details.
    - `POST /api/listings` saves an edited draft and moves its image into permanent listing storage.
    - `GET /api/listings` and `GET /api/listings/:id` retrieve saved drafts.
    - `DELETE /api/listings/:id` deletes a draft and its image.
    - `GET /api/health` checks API availability.

   Temporary images older than 24 hours are removed when the API starts. Failed analyses also remove their temporary image. Saved listing images are served from `/uploads/listings/`.

## Useful commands

```bash
npm run build                         # Build API and frontend
npm test --workspace @ai-lens/api    # Run API tests with a mocked Gemini provider
npm run db:studio                     # Open Prisma Studio
docker compose down                   # Stop PostgreSQL (keeps its named volume)
```

To remove the local database and all its data, run `docker compose down -v`.
To regenerate the synthetic demo illustrations, run `node apps/web/scripts/generate-demo-assets.mjs`.

## Environment

See `.env.example` for the available variables. Never commit a real `.env` file or API credentials.
