# Intelligence Grid

Angular client for the predictive search catalog. The layout matches the Intelligence Grid in [ai-predictive-search](https://github.com/ManjuriChd/ai-predictive-search). Data comes from the [.NET API](https://github.com/ManjuriChd/dot-net-services), which reads the [PostgreSQL catalog](https://github.com/ManjuriChd/postgres-db-code).

## Run

Start the API on `http://localhost:5080` (the `http` launch profile), then:

```bash
npm start
```

Open `http://localhost:4200/`. The dev server proxies `/api` to the .NET service, which already allows that origin.

- `GET /api/models` searches and pages the catalog (`q`, `sortKey`, `sortDir`, `offset`, `limit`).
- `GET /api/models/suggestions` returns type-ahead matches.

A production build calls `http://localhost:5080` directly. Change `apiBaseUrl` in `src/environments/environment.ts` when the API is hosted elsewhere.
