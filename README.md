# Intelligence Grid

Angular client for the predictive search catalog. The layout matches the Intelligence Grid in [ai-predictive-search](https://github.com/ManjuriChd/ai-predictive-search). Data comes from the [.NET API](https://github.com/ManjuriChd/dot-net-services), which reads the [PostgreSQL catalog](https://github.com/ManjuriChd/postgres-db-code).

## Try it

https://manjurichd.github.io/frontend-angular-code/

## Run

```bash
npm start
```

Open `http://localhost:4200/`. Local development calls `https://threaded-rural-firmware-seller.trycloudflare.com/api` for search and suggestions. That host already allows this origin. Set `apiBaseUrl` to the tunnel host; the app adds `/api` itself.

- `GET /api/models` searches and pages the catalog (`q`, `sortKey`, `sortDir`, `offset`, `limit`).
- `GET /api/models/suggestions` returns type-ahead matches.

A production build calls `https://threaded-rural-firmware-seller.trycloudflare.com/api`. Change `apiBaseUrl` in `src/environments/environment.ts` when the API moves.

## Tests

Frontend Playwright tests live in `e2e/`. They drive this UI in a browser and stub the catalog responses, so they stay in this repo. The API has its own tests.

```bash
npm run e2e
```
