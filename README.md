# Athenaeum LMS — Library Management System

Full-stack **Library Management System** built with **React.js, Vite, Tailwind CSS, Recharts, Lucide Icons, Node.js, Express.js**, and dual live database implementations for **Oracle AI Database (SQL & PL/SQL)** and **MongoDB (`LibraryDB`)**.

- **GitHub Repository**: https://github.com/MansoorSyed18/athenaeum-lms
- **Live Frontend URL**: *Pending cloud hosting authentication (Vercel / Netlify)*
- **Live Backend API URL**: *Pending cloud hosting authentication (Render / Railway)*

---

## Table of Contents

1. [Features Implemented](#features-implemented)
2. [Technology Stack](#technology-stack)
3. [Architecture](#architecture)
4. [Project Structure](#project-structure)
5. [Installation & Environment Variables](#installation--environment-variables)
6. [Database Setup (Oracle & MongoDB)](#database-setup-oracle--mongodb)
7. [Database Schema & SQL/PL-SQL Implementation](#database-schema--sqlpl-sql-implementation)
8. [REST API Endpoints](#rest-api-endpoints)
9. [Testing Instructions](#testing-instructions)
10. [Deployment Architecture & CI/CD](#deployment-architecture--cicd)

---

## Features Implemented

- **Executive Dashboard**: 6 real-time KPI cards (Total Books, Available Books, Issued Books, Total Members, Pending Returns, Total Fines Collected), Book Inventory Bar Chart, Weekly Issue/Return Area Chart, Recently Issued list, Pending Returns table with 1-click return, and Quick Actions.
- **Books Management**: Add, edit, view, delete (with referential integrity checks), search by title/author/publisher, filter by author or available-only, and sort by title/price/stock.
- **Authors Directory**: Add/edit/delete authors, search, and inspect every book written by each author.
- **Members Registry**: Register, edit, delete, search members, and inspect per-member borrowing history.
- **Issue & Return Desk**: Issue books with automatic availability checks, duplicate-issue prevention, and zero-stock blocking; process returns with automatic stock restoration and overdue fine calculation.
- **Fine Management**: View total fines collected, inspect fine ledger linked to issues, and assess fines on issues.
- **Reports & CSV Export**: Issued Books, Pending Returns, Available Inventory, Member-wise Issues, and Total Fine Collection reports with CSV download.
- **Database Operations Console**: Dedicated Oracle SQL / PL-SQL and MongoDB (`LibraryDB`) tabs with syntax-highlighted code blocks, copy-to-clipboard buttons, live connection diagnostics, and live query previews.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Lucide React, Recharts |
| **Backend** | Node.js 20 (ESM), Express.js, `cors`, `dotenv` |
| **Relational Database** | Oracle AI Database Free (`oracledb` Thin Mode), SQL, PL/SQL Procedures & Triggers |
| **NoSQL Database** | MongoDB Community / Atlas (`mongodb` Node driver, `LibraryDB` & Aggregation Pipeline) |
| **CI/CD & Hosting Blueprints** | GitHub Actions (`.github/workflows/ci.yml`), Render (`render.yaml`), Vercel (`frontend/vercel.json`) |

---

## Architecture

- **Frontend (`frontend/`)**: Single-page React dashboard consuming REST endpoints via `VITE_API_URL` (defaults to `/api` via Vite dev proxy locally, and points to the deployed Express API URL in production).
- **Backend (`backend/`)**: Express REST API delegating to an adapter selected by `repositories/index.js`:
  - `OracleRepository`: Executes SQL queries, `VW_BOOK_ISSUE_DETAILS` reads, and `ISSUE_BOOK` / `RETURN_BOOK` PL/SQL procedures via `oracledb` Thin Mode.
  - `MongoRepository`: Operates on `LibraryDB` collections (`authors`, `books`, `members`, `book_issues`) using `ObjectId` references, atomic `findOneAndUpdate`, and `$group` aggregation pipelines.
  - `LocalRepository`: Persistent JSON development fallback used **only** when `DB_MODE=local` or when neither Oracle nor MongoDB is configured. If a configured/requested database fails, the API refuses silent fallback and returns HTTP `503`.
- **Independent Provider Selection**: Both databases expose independent connection checks and can be targeted individually via `?db=oracle` or `?db=mongodb` (or switched via `POST /api/system/provider`), reported via the `X-Database-Provider` response header.

---

## Project Structure

```text
library-management-system/
├── .env.example
├── .gitignore
├── render.yaml                         # Render free-tier Express Web Service blueprint
├── README.md
├── DATABASE_INTEGRATION_REPORT.md
├── .github/workflows/ci.yml            # Automated CI (tests + production build)
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/env.js
│   │   ├── db/ (oracleClient.js, mongoClient.js, seedData.js)
│   │   ├── repositories/ (index.js, oracleRepository.js, mongoRepository.js, localRepository.js, errors.js)
│   │   └── routes/index.js
│   └── tests/ (library.test.js, mongo.live.test.js, oracle.live.test.js)
├── frontend/
│   ├── package.json
│   ├── vercel.json                     # Vercel SPA rewrite & Vite build config
│   ├── vite.config.js
│   └── src/ (api/, components/, pages/, utils/)
├── database/
│   ├── oracle/ (setup_user.sql, schema.sql, triggers.sql, procedures.sql, sample_data.sql, queries.sql)
│   └── mongodb/ (sample_data.js, operations.js)
└── documentation/
    ├── ARCHITECTURE_AND_DB_GUIDE.md
    └── PROJECT_DEMONSTRATION_GUIDE.md
```

---

## Installation & Environment Variables

```bash
git clone https://github.com/MansoorSyed18/athenaeum-lms.git
cd athenaeum-lms
cp .env.example .env

cd backend && npm install
cd ../frontend && npm install
```

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `PORT` | Express API port | `5000` |
| `NODE_ENV` | Runtime mode | `development` / `production` |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma-separated | `http://localhost:5173` |
| `DB_MODE` | `auto` \| `oracle` \| `mongodb` \| `local` | `auto` |
| `ORACLE_USER` | Oracle schema username | `LIBRARY_APP` |
| `ORACLE_PASSWORD` | Oracle schema password (never commit!) | *(secret)* |
| `ORACLE_CONNECT_STRING` | Easy Connect string | `localhost:1521/FREEPDB1` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017` |
| `MONGODB_DB` | MongoDB database name | `LibraryDB` |
| `VITE_API_URL` | Frontend API base URL for production builds | `/api` |
| `LOAN_PERIOD_DAYS` | Days before overdue fine applies | `14` |
| `DAILY_FINE_AMOUNT` | Fine per overdue day | `2.00` |

---

## Database Setup (Oracle & MongoDB)

### Oracle SQL & PL/SQL (`database/oracle/`)

Run in dependency order via SQL\*Plus or SQLcl:

```bash
sql sys/<SYS_PASSWORD>@localhost:1521/FREEPDB1 as sysdba @database/oracle/setup_user.sql <APP_PASSWORD>
sql LIBRARY_APP/<APP_PASSWORD>@localhost:1521/FREEPDB1 @database/oracle/schema.sql
sql LIBRARY_APP/<APP_PASSWORD>@localhost:1521/FREEPDB1 @database/oracle/triggers.sql
sql LIBRARY_APP/<APP_PASSWORD>@localhost:1521/FREEPDB1 @database/oracle/procedures.sql
sql LIBRARY_APP/<APP_PASSWORD>@localhost:1521/FREEPDB1 @database/oracle/sample_data.sql
sql LIBRARY_APP/<APP_PASSWORD>@localhost:1521/FREEPDB1 @database/oracle/queries.sql
```

### MongoDB (`database/mongodb/`)

```bash
mongosh "mongodb://127.0.0.1:27017/LibraryDB" database/mongodb/sample_data.js
mongosh "mongodb://127.0.0.1:27017/LibraryDB" database/mongodb/operations.js
```

---

## Database Schema & SQL/PL-SQL Implementation

- **Oracle Tables**: `AUTHOR`, `BOOK` (`FK -> AUTHOR`), `MEMBER` (`UNIQUE Email`, `UNIQUE Phone`), `BOOK_ISSUE` (`FK -> BOOK`, `FK -> MEMBER`, unique function-based index `UQ_ACTIVE_MEMBER_BOOK_ISSUE`), and `FINE` (`FK -> BOOK_ISSUE`).
- **View**: `VW_BOOK_ISSUE_DETAILS` joining all 5 tables.
- **Trigger**: `TRG_PREVENT_ZERO_ISSUE` (`BEFORE INSERT ON BOOK_ISSUE`) raises `ORA-20001` if `Available_Quantity <= 0` without modifying `BOOK` (preventing double inventory decrement).
- **Procedures**: `ISSUE_BOOK` (locks row `FOR UPDATE`, validates member/book/duplicate issue, inserts issue, decrements stock once) and `RETURN_BOOK` (restores stock, computes overdue fine beyond 14 days, upserts `FINE`).
- **MongoDB (`LibraryDB`)**: `authors`, `books`, `members`, `book_issues` collections with `ObjectId` references and all 11 CRUD, sorting, projection, `limit(5)`, and `$group` aggregation tasks in `operations.js`.

---

## REST API Endpoints

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Service health & independent Oracle/MongoDB status |
| `GET /api/system/status` | Active provider, Oracle & MongoDB states, loan policy |
| `POST /api/system/provider` | Switch active provider (`oracle` \| `mongodb` \| `local`) |
| `GET /api/dashboard` | KPI metrics, Recharts datasets, recent issues, pending returns |
| `GET/POST/PUT/DELETE /api/books` | Full book catalog CRUD, search, author/stock filters, sorting |
| `GET/POST/PUT/DELETE /api/authors` | Author directory CRUD with per-author books list |
| `GET/POST/PUT/DELETE /api/members` | Member registry CRUD and search |
| `GET/POST /api/issues`, `POST /api/issues/:id/return` | Issue & return workflows with stock & fine updates |
| `GET/POST /api/fines` | Fine collection ledger & manual fine assessment |
| `GET /api/reports/:type` | `issued`, `pending`, `inventory`, `member-issues`, `fines` |
| `GET /api/db-ops/scripts`, `POST /api/db-ops/preview` | Script inspection & live query previews |

---

## Testing Instructions

```bash
# Run full backend suite (local, live MongoDB, and live Oracle tests)
cd backend && npm test

# Run core offline/local suite only (used in CI)
cd backend && DB_MODE=local node --test tests/library.test.js

# Build frontend for production
cd frontend && npm run build
```

---

## Deployment Architecture & CI/CD

- **Continuous Integration ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))**: Automatically runs backend unit/API/static SQL & MongoDB tests and the frontend Vite production build on every push or PR to `main`.
- **Recommended Free Cloud Topology**:
  - **Frontend**: **Vercel** (using `frontend/vercel.json`, Root Directory: `frontend`, Build Env: `VITE_API_URL=https://<your-render-api>.onrender.com/api`).
  - **Backend API**: **Render Web Service** (using `render.yaml`, Root Directory: `backend`, `DB_MODE=mongodb`, `MONGODB_URI`, `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`).
  - **Managed Database**: **MongoDB Atlas** (Free M0 cluster) for cloud deployment, or Oracle Autonomous Database Always Free.
- **Required Provider Environment Secrets** (configured only in hosting dashboards, never committed):
  - `MONGODB_URI` (MongoDB Atlas connection string)
  - `CORS_ORIGIN` (deployed frontend origin URL)
  - `VITE_API_URL` (deployed backend `/api` URL)
