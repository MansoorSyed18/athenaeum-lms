# Athenaeum LMS — Database Integration Report

## 1. Installation Status & Component Versions

| Component | Version / Image | Location / Runtime | Status |
| :--- | :--- | :--- | :--- |
| **WSL2** | `3.0.5` (`Default Version: 2`) | Windows 11 Home (`10.0.26200`) | **Installed & Active** |
| **Ubuntu WSL2 Distro** | `Ubuntu 26.04 LTS` (`resolute`) | WSL2 (`systemd=true`, `.wslconfig` `memory=6GB`, `processors=4`) | **Running** |
| **Docker Engine** | Server `29.10.1` / Client `29.10.1` | Inside Ubuntu WSL2 (`docker.service` enabled) | **Running & Verified (`hello-world`)** |
| **Oracle AI Database Free** | `23.26.4.0.0` (`container-registry.oracle.com/database/free:latest`) | Container `oracle-free` (`--memory=4g`, `--cpus=3`, `--restart=unless-stopped`, volume `oracle-free-data`, port `1521`) | **Healthy & Live (`FREE`, `FREEPDB1`)** |
| **Oracle SQLcl** | `26.3.1.0` (`Build 26.3.1.301.1413`) | `C:\Users\smans\databases\sqlcl\sqlcl\bin\sql.exe` | **Installed & Verified** |
| **MongoDB Community Server** | `v9.0.8` | `C:\Users\smans\databases\mongodb\...\mongod.exe` (`dbPath: C:\Users\smans\databases\mongodb-data`, port `27017`) | **Running & Live** |
| **MongoDB Shell (`mongosh`)** | `2.14.3` | `C:\Users\smans\databases\mongosh\...\mongosh.exe` | **Installed & Verified** |
| **Node.js Backend Drivers** | `oracledb ^6.7.0` (Thin Mode), `mongodb ^6.12.0` | `backend/node_modules` | **Installed & Live** |

---

## 2. Database Configuration & Secret Management (No Credentials Exposed)

- Configuration stored exclusively in `.env` (excluded from Git via `.gitignore`):
  - `DB_MODE=auto` (selects Oracle primary when connected; refuses silent JSON fallback when any configured database fails)
  - `ORACLE_USER=LIBRARY_APP`
  - `ORACLE_PASSWORD=<generated-25-char-secret-in-.env>`
  - `ORACLE_CONNECT_STRING=localhost:1521/FREEPDB1`
  - `MONGODB_URI=mongodb://127.0.0.1:27017`
  - `MONGODB_DB=LibraryDB`
- Temporary root secret used during container bootstrap was removed (`rm -f /root/.oracle_sys_secret`) after `LIBRARY_APP` provisioning completed.

---

## 3. Oracle Database & PL/SQL Verification Results (LIVE)

Executed all 6 scripts in dependency order against `localhost:1521/FREEPDB1`:
1. `setup_user.sql`: Created schema `LIBRARY_APP` with `CREATE SESSION`, `CREATE TABLE`, `CREATE VIEW`, `CREATE PROCEDURE`, `CREATE TRIGGER`, `CREATE SEQUENCE`, and `QUOTA UNLIMITED ON USERS`.
2. `schema.sql`: Created 5 tables (`AUTHOR`, `BOOK`, `MEMBER`, `BOOK_ISSUE`, `FINE`), 5 Primary Keys, 4 Foreign Keys, check/unique constraints, `UQ_ACTIVE_MEMBER_BOOK_ISSUE` unique index, and `VW_BOOK_ISSUE_DETAILS`.
3. `triggers.sql`: Compiled `TRG_PREVENT_ZERO_ISSUE` (`BEFORE INSERT ON BOOK_ISSUE FOR EACH ROW`), validating `Available_Quantity > 0` without modifying `BOOK` (preventing double inventory decrement).
4. `procedures.sql`: Compiled `ISSUE_BOOK` and `RETURN_BOOK` with row-level `FOR UPDATE` locking, `SAVEPOINT` / `ROLLBACK TO` exception handling, duplicate-issue protection, and `MERGE INTO FINE`.
5. `sample_data.sql`: Seeded 10 authors, 12 books (including Book `#11` with `0` stock), 10 members, 7 issues (4 pending, 3 returned), 3 fines (`$26.00`), and reset identity sequences.
6. `queries.sql`: Verified all reporting queries (`11` distinct available titles, `51` total available copies, `4` members with pending returns, `3` fine records totaling `26`, `7` rows in `VW_BOOK_ISSUE_DETAILS` and Task 13 report).

---

## 4. MongoDB Verification Results (LIVE)

- Connected to `mongodb://127.0.0.1:27017/LibraryDB` (`ping: 1`).
- Verified all 4 collections (`authors`: 10, `books`: 12, `members`: 10, `book_issues`: 7) persisted across Windows reboot in `C:\Users\smans\databases\mongodb-data`.
- Verified `operations.js` (all 11 CRUD, filter, sort, projection, limit, and `$group` aggregation tasks) and `MongoRepository` via Express API.

---

## 5. Backend Integration & Automated Test Results

- **`node --test tests/oracle.live.test.js`**: **1/1 Passed**
  - Verified `SELECT 1 FROM DUAL`, 5 tables, 5 PKs + 4 FKs, `VW_BOOK_ISSUE_DETAILS`, direct `INSERT INTO BOOK_ISSUE` trigger block (`ORA-20001`), Author/Book/Member CRUD, duplicate email `409`, `ISSUE_BOOK` stock decrement (`3 -> 2`, single decrement), zero-stock `409`, `RETURN_BOOK` stock restore (`2 -> 3`) + `$4` fine assessment, all 5 reports (`X-Database-Provider: oracle`), and clean test record teardown.
- **`node --test tests/mongo.live.test.js`**: **1/1 Passed**
  - Verified live MongoDB `LibraryDB` KPIs, CRUD, duplicate email `409`, issue/return stock consistency (`2 -> 1 -> 2`), overdue `$10` fine calculation, all 5 reports (`X-Database-Provider: mongodb`), and clean teardown.
- **`npm test` (`node --test tests`)**: **8/8 Passed, 0 Failed, 0 Skipped**
  - `tests/library.test.js`: 6/6 passed (repository logic, fine math, reports, Express CRUD, static SQL/Mongo checks, `503` no-silent-fallback enforcement).
  - `tests/mongo.live.test.js`: 1/1 passed.
  - `tests/oracle.live.test.js`: 1/1 passed.
- **`npm run build` (Frontend Vite Production Build)**: Succeeded cleanly (`dist/`).

---

## 6. Exact Startup & Restart Commands

### 1. Start MongoDB Server (Terminal 1)
```powershell
& "C:\Users\smans\databases\mongodb\mongodb-win32-x86_64-windows-9.0.8\bin\mongod.exe" --config "C:\Users\smans\databases\mongod.cfg"
```

### 2. Ensure WSL2 + Oracle Container Are Running (Terminal 2 / Background)
```powershell
wsl -d Ubuntu -u root -- bash -c "systemctl start docker && docker start oracle-free"
# Optional keepalive in a PowerShell window so WSL2 does not auto-suspend after 60s idle:
wsl -d Ubuntu -u root -- sleep infinity
```

### 3. Start Backend & Frontend (Terminals 3 & 4)
```powershell
cd C:\Users\smans\.gemini\antigravity\scratch\library-management-system\backend
npm run dev
```
```powershell
cd C:\Users\smans\.gemini\antigravity\scratch\library-management-system\frontend
npm run dev
```

### 4. Shutdown Commands
```powershell
& "C:\Users\smans\databases\mongosh\mongosh-2.14.3-win32-x64\bin\mongosh.exe" --eval "db.getSiblingDB('admin').shutdownServer()"
wsl -d Ubuntu -u root -- docker stop oracle-free
```
