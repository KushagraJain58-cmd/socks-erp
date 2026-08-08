# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

A socks-manufacturing ERP with an inventory/production-flow focus. Two independent apps in sibling folders:

- `socksERP_backend/` — Node/Express + MongoDB (Mongoose) REST API
- `socksERP_frontend/` — React 18 (Create React App) SPA, Tailwind + Ant Design

Note: package names and the backend Git remote still reference an unrelated legacy "polstrat" project. A lot of the backend's `utils/` and the frontend's `Styles/` + map/social/grievance code are leftovers from that codebase and are **not** wired into the current app. The live feature set is the inventory flow described below — prefer the modules/pages listed here over the dormant legacy files.

## Commands

Backend (run from `socksERP_backend/`):
```bash
npm run dev          # nodemon ./src/index.js (same as npm start)
node importAdminUser.js   # seed/create the initial Admin user
```

Frontend (run from `socksERP_frontend/`):
```bash
npm start            # CRA dev server on PORT 3000
npm run build        # CI=false react-scripts build
npm test             # react-scripts test (Jest) — no app tests currently exist
```

There is no lint step and no backend test runner configured.

### Environment

- Backend `.env`: `PORT`, `SECRET_KEY` (JWT signing), `DATABASE_URL` (Mongo connection), `BCRYPT_SALT`
- Frontend `.env`: `REACT_APP_API_URL` (base URL of the backend, e.g. `http://localhost:8100`)

## Backend architecture

Entry point `src/index.js` connects to Mongo (`config/config.database.js`), mounts routers under `/api/*`, and ends with a 404 + `errorHandler`.

**Module pattern** — each domain lives in `src/modules/<name>/` as a vertical slice:
```
<name>.model.js       Mongoose schema
<name>.service.js     business logic (static-method class), throws http-errors
<name>.controller.js  thin: calls service, wraps result in Responses.*, sets status
<name>.validation.js  express-validator chains (where present)
```
Routes in `src/routes/<name>.route.js` wire `verifyToken` + `authorizeRoles(...)` to controller methods. To add an endpoint: extend the service, add a controller method, register the route.

Domains: `brand`, `category`, `quality`, `item`, `inventory`, `processFlow`, `user`, `auditLog`.

**Response envelope** — always return via `utils/utils.response.js`:
`{ status, message, data, error }`. Services throw `http-errors` (`BadRequest`, `NotFound`, `Forbidden`); controllers catch and emit `Responses.errorResponse(error)` with `error.status || 500`.

**Auth** — `utils/utils.accessToken.js`. JWT (12h) signs a `{ user }` payload; `verifyToken` reads the `Bearer` token and sets `req.authData.user`. `middleware/authorizeRoles.js` gates routes by `req.authData.user.role`. The `accesscontrol` config in `middleware/roles.js` is legacy and unused — role checks go through `authorizeRoles`.

### Domain model & the inventory flow

This is the core of the app. Reference data forms a hierarchy:

```
Brand
 └─ Category (belongs to one Brand; has many Qualities; forSchool flag)
     └─ Item (unique per name+brand+category)
Quality (global; referenced by Category and inventory records)
```
`ItemService.validateRelations` enforces that a Category's `brand` matches the Item's `brand`.

Production is modeled as stock moving through ordered **stages**. The default flow (`processFlow.service.js` `DEFAULT_PROCESS_FLOW`) is:
`Machine → Silia → Unfinished / Loose → Press → Finished Stock → Orders → Dispatched`. A single editable ProcessFlow document overrides this at runtime.

Two inventory collections:
- `InventoryBalance` — current on-hand quantity, unique per `(item, quality, stage)`. `adjustBalance` upserts a delta and **deletes the row when quantity hits 0**.
- `InventoryBatch` — append-only log of movements; each batch has embedded `entries[]` recording item/quality/brand/category, `quantity`, `fromStage`/`toStage`, optional `order` snapshot and `linkedOrder`. Orders live in `order.model.js`.

**Role-to-stage binding** (`inventory.service.js` `ROLE_TO_STAGE`): non-Admin/Manager users can only record into the stage their role owns (e.g. `MachineStaff → "Machine"`, `Sales → "Orders"`). Admin/Manager may target any stage. `Machine` is the entry stage (no source); `Press` can pull from Machine/Silia/Unfinished.

User roles (`user.model.js` `USER_ROLES`, mirrored in `AssetsPage.js` and `RouteApp.js`):
`Admin, Manager, YarnStaff, MachineStaff, SiliaStaff, UnfinishedStaff, PressPackagingStaff, FinishedStaff, Sales, DispatchStaff`. **Keep these three lists in sync when changing roles.**

## Frontend architecture

`index.js → App.js → AppContextProvider → AppProvider → RouteApp`.

**Routing** (`routes/RouteApp.js`) — `createBrowserRouter`. `/` is the login page; everything else is nested under `ProtectedLayout` (redirects to `/` unless `isLoggedIn`). The navbar + sidebar and the role-filtered nav list (`getNavigationItems`) live in this same file. Pages: Dashboard, Assets, Items List, Current Balances, Saved Records, Orders.

**State/auth** — `context/AppContextProvider.js` is the single source of truth: `isLoggedIn`, `themes` (light/dark via `document.body.className`), `handleLogout`, and `user` (parsed from `localStorage`). Auth state is derived from `client-token` + `user` in `localStorage`; there is no global Redux/store.

**Data fetching** — `react-query` (`useQuery`/`useMutation`) against `useAxiosInstance` (`lib/useAxiosInstance.js`), which injects the `Bearer` token and, on `"Access Denied"`/suspended responses, logs out and redirects. Note `lib/axios.js` is a separate, static-token instance — prefer the hook. The token is read from `localStorage` at instance-creation time.

**UI conventions** — Tailwind utility classes drive layout; theme colors come from CSS custom properties (`var(--panel)`, `var(--accent)`, `var(--text-strong)`, etc.), so dark/light works automatically. Icons are `lucide-react`. The management screens (e.g. `Pages/AssetsPage.js`, ~1000 lines) are self-contained: they define their own form defaults, `ModalShell`, react-query CRUD against `/api/*`, and tab state in one file. The shared `Components/` (PageHeading, SearchFilter, FilterContainer, DeleteModal, Stats) are partly legacy — check whether a page already inlines what you need before importing them.

## Conventions when extending

- Backend: keep the model→service→controller→route slice; throw `http-errors` in services, never build response objects there. Mongoose compound-unique indexes are used for natural keys (e.g. Item `name+brand+category`) — update them when changing identity fields.
- A new reference field on Item/Category/etc. typically needs: the Mongoose schema field, service create/update payload picking + validation, the `.populate(...)` chains in `getAll`/`update`/`remove`, and the corresponding form + table in the page that manages it (e.g. `AssetsPage.js`).
- Frontend filters/forms are driven by `useQuery` lookups of the reference collections (`/api/brands`, `/api/categories`, `/api/qualities`, `/api/items`); reuse those queries rather than refetching ad hoc.
