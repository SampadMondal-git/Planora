# Planora

Planora is a travel planner with a React/Vite frontend and an Express/MongoDB
backend. Users can create an account, sign in, save trips, and keep trip-day
notes associated with their account.

## Project layout

```text
frontend/  React, Vite, and the browser app
backend/   Express API, MongoDB models, and authentication
```

## Run locally

Requirements: Node.js 20.19+ and a running local MongoDB server.

Install dependencies from the repository root:

```powershell
npm install --prefix frontend
npm install --prefix backend
```

Create the backend environment file:

```powershell
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` and replace `JWT_SECRET` with a random value of at least
32 characters. The example uses `mongodb://localhost:27017/planora`; MongoDB
must be running locally.

Start the API in one terminal:

```powershell
npm --prefix backend run dev
```

Start the frontend in another terminal:

```powershell
npm --prefix frontend run dev
```

Open the Vite URL printed in the frontend terminal (normally
`http://localhost:5173`). Vite proxies `/api` requests to the backend at port
4000.

## API overview

- `POST /api/auth/signup` and `POST /api/auth/login` create an HTTP-only session
  cookie.
- `POST /api/auth/logout` clears the session; `GET /api/auth/me` returns the
  current user.
- Authenticated `GET /api/locations/search?q=...` proxies destination searches
  to the Open-Meteo geocoding API for no-key autocomplete suggestions.
- Authenticated `GET`, `POST`, and `DELETE /api/trips` endpoints manage a user's
  trips; `PATCH /api/trips/:tripId/notes` saves day plans.
- Trip records are always queried by the authenticated user ID.

Do not commit `.env` files. For deployment, use a hosted MongoDB connection
string and host the API separately from the Vercel frontend; a
`localhost` MongoDB URI is only reachable from the machine running MongoDB.

For Vercel, set the project's root directory to `frontend`. The Vite build
tools are production dependencies, so the build also works when the host omits
development dependencies. Deploy the backend to a Node.js host and configure
`MONGODB_URI`, `JWT_SECRET`, and `FRONTEND_ORIGIN` there. Set `FRONTEND_ORIGIN`
to the frontend's exact HTTPS origin without a trailing slash. The Vercel
configuration proxies `/api` requests to the backend so session cookies stay
same-origin; `VITE_API_URL` is only used for local development.
