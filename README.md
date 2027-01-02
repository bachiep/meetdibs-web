# MeetDibs Web

MeetDibs helps teams find available meeting rooms, book equipment and release unused rooms. This React and Vite application connects to [MeetDibs API](https://github.com/bachiep/meetdibs-api).

Users can switch companies, see today's schedule and their own calendar, book rooms, edit or cancel meetings, and check in or out with a QR code. Administrators can review the company overview and manage users, roles, rooms, equipment and booking rules.

## Run locally

Start the API first using its [setup guide](https://github.com/bachiep/meetdibs-api#run-locally). In this repository, run:

```sh
docker compose up -d --build --wait
```

Open [localhost:8080](http://localhost:8080). Nginx serves the application and proxies `/api` to the backend. Both share one origin, so browser sessions work without CORS configuration.

To stop the stack, run `docker compose down` here first, then in the API repository. The web container must disconnect before Docker can remove the API network.

### Development

Use Node.js 24 (24.7 or later in the 24.x series). Start `npm run dev` in the API repository, then run:

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). Vite proxies `/api` to port 3000.

### Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
./docker/smoke-test.sh http://localhost:8080   # requires the running stack
```

**Run browser tests only against an isolated stack with sample data.** Tests change and restore account roles. An interrupted run may leave changes behind. Seed the database using the API guide, then run:

```sh
npx playwright install chromium   # first run only
npm run test:e2e
```

CI runs browser tests against the API's `develop` branch. Merge any required API changes first. The separate Nginx check uses `docker/fake-api.mjs`.

## Project structure

```text
src/
  main.tsx          Application entry point
  app/              Routes, layout, navigation and role guards
  features/         Feature modules including booking, meetings and administration
  shared/           API client, time utilities and theme support
    ui/             Buttons, inputs, tables and dialogs
api/openapi.json    Copy of the API contract used for type generation
test/               Unit tests
e2e/                Browser tests for mobile and desktop
docker/             Nginx configuration and smoke tests
```

- Company routes start with `/c/<company-id>/` so different tabs can open different companies. Company API functions take the company ID first and send it in the `Company-Id` header.
- Each company has a separate `QueryClient` that is discarded on exit (`src/app/in-company.tsx`). The outer client retains the session and company list.
- Dependencies flow from `app` to `features` to `shared`. Declare cross-feature imports in `featureUses` in `eslint.config.js`. ESLint rejects undeclared dependencies and cycles.

### Updating the API contract

Copy the backend's `openapi.json` to `api/openapi.json` and run `npm run api:types`. Run `npm run typecheck` to catch incompatible calls.

See the [contribution guide](CONTRIBUTING.md).
