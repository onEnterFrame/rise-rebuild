# Rise Rebuild

Recover lost Articulate Rise courses. Upload a published SCORM/xAPI package, extract all content, and rebuild it as an editable Rise course via a Chrome extension.

## Architecture

```
Vue 3 Client (Vite + TailwindCSS)     Chrome Extension (Manifest V3)
         │                                      │
         ▼                                      ▼
   Express API Server  ◄──────────────  rise.articulate.com
         │                              (Rise authoring API)
         ▼
   Supabase (Auth + DB + Storage)
```

## Repo Structure

- `api/` - Express + TypeScript backend (port 3032)
- `client/` - Vue 3 + Vite + TailwindCSS frontend (port 5177)
- `extension/` - Chrome extension (Manifest V3)
- `supabase/` - Database schema

## Development

### API
```bash
cd api
npm install
cp .env.example .env  # Fill in Supabase + Stripe keys
npm run dev
```

### Client
```bash
cd client
npm install
cp .env.example .env  # Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev
```

### Extension
Load `extension/` as an unpacked extension in Chrome developer mode.

## Deployment

- **API**: Render.com web service
- **Client**: Render.com static site
- **Database**: Supabase (standalone project)
- **Payments**: Stripe one-time payment ($9.99 per rebuild)
