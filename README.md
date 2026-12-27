# Transport Hisab

Transport Hisab is a React client and Express/MongoDB API for managing transport trips, expenses and balances.

## Requirements

- Node.js 22.12 or newer
- MongoDB 7 or a reachable MongoDB Atlas cluster

## Run locally

In one terminal, configure and start the API:

```powershell
Copy-Item server\.env.example server\.env
Set-Location server
npm ci
npm run dev
```

In a second terminal from the repository root, start the client:

```powershell
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open `http://localhost:5173`. The client proxies `/api` to `http://localhost:5000` by default. Set `VITE_API_BASE_URL` in `.env.local` to use another local API origin.

## Production deployment on Vercel

Deploy the API and client as separate Vercel projects:

1. **API:** Import the repository, set the Root Directory to `server`, and configure `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`. Use the production example only as a variable-name reference. Use distinct random JWT secrets of at least 32 characters. The Express app is exported from `server/src/app.ts` and detected by Vercel.
2. Deploy the API and verify its `/api/health` endpoint responds with JSON.
3. **Client:** Import the repository as a separate project with the repository root as its Root Directory and the Vite framework preset. Vercel builds with `npm run build` and serves `dist`.
4. Set `CLIENT_URL` in the API project to the exact production client origin. Update the API destination in `vercel.json` to the deployed API origin before deploying the client.
5. After deployment, verify login, trip create/edit, and marking a transporter balance cleared using test data.

Run the local release checks before deploying:

```powershell
npm run check:production
```

Never commit `.env` files or put server secrets in client-side `VITE_*` variables.