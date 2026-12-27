# Krikbuzz Live — redesign

This is a separate visual redesign of the Krikbuzz Live frontend. It keeps the existing React components, API calls, WebSocket handling, authentication, predictions, chat, and match interactions. The original project and the existing Render deployment are not changed.

## Run locally

Start the matching backend from the original project first. By default it must be available at `http://127.0.0.1:8000`. Copy `.env.example` to `.env` to change the API and WebSocket origins.

```powershell
cd frontend-redesign
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Create a production build

```powershell
npm run build
npm run preview
```

Vite writes the static production site to `dist/`. This creates a build artifact on your computer; it does not publish a new public URL. To get a separate public link, deploy this folder as a new frontend service and set `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` to a compatible backend. The backend must allow the new frontend domain through CORS. The existing `krikbuzz-live-cwhr.onrender.com` deployment is untouched.

The backend currently allows local Vite origins. If the redesigned frontend is deployed on a different domain, configure the backend CORS allowlist and frontend API/WebSocket origin for that deployment before publishing it.
