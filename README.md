# Rodic Consultants — Site Inspection Management System (Assignment 1)

Offline-first mobile field inspection app (**React Native / Expo**) + contractor web portal (**React / Vite / TypeScript**) backed by a shared **Node.js / Express / MongoDB** REST API.

---

## 1. One-Command Start (Docker Compose)

From the repository root:

```powershell
docker compose up --build
```

This single command starts:
1. **`mongodb`** (`mongo:6`) with healthcheck and persistent volume `mongo_data`
2. **`api`** (`backend/` on `http://localhost:3000`) waiting for MongoDB health
3. **`seed`** automatically loads sample users and RFIs (`ChangeMe123!`)
4. **`web-portal`** (`frontend/` on `http://localhost:3001`) served via Nginx

Verify API readiness at `http://localhost:3000/health` and open the Contractor Web Portal at `http://localhost:3001`.  
Stop the stack with:

```powershell
docker compose down
```

### Seeded Credentials

| Role | Email / ID | Password |
|------|------------|----------|
| Contractor (Web Portal) | `contractor@rodic.com` | `ChangeMe123!` |
| Site Engineer 1–3 (Mobile / API) | `engineer1@rodic.com` (`engineer2`, `engineer3`) | `ChangeMe123!` |

The seeded users are local development fixtures only. The mobile app authenticates against the API; it has no built-in demo login. Do not run the seed script against production. Production users and engineer assignments must exist in the deployed database before they can sign in or see RFIs.
---

## 2. Running Locally Without Docker

### Backend (`http://localhost:3000`)
Ensure MongoDB is running at `mongodb://127.0.0.1:27017/rodic_assignment`:
```powershell
Set-Location backend
Copy-Item .env.example .env
npm ci
npm run seed
npm start
```

### Web Contractor Portal (`http://localhost:3001`)
```powershell
Set-Location frontend
Copy-Item .env.example .env
npm install
npm run dev
```

### Mobile App (React Native + Expo)
```powershell
Set-Location mobile
Copy-Item .env.example .env
npm install
npx expo start --localhost
```
- Press `a` for Android emulator (`EXPO_PUBLIC_API_URL=http://10.0.2.2:3000/api/v1` in `mobile/.env`).
- For a physical Android device, set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3000/api/v1` in `mobile/.env`.

---

## 3. Building the Android APK (Assignment Deliverable)

### Option A — EAS Build (outputs installable `.apk` via `mobile/eas.json`)
```powershell
Set-Location mobile
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

### Option B — Local Android Gradle Release Build
```powershell
Set-Location mobile
npx expo prebuild --platform android
Set-Location android
.\gradlew assembleRelease
```
The release APK is generated at `mobile/android/app/build/outputs/apk/release/app-release.apk`.

---

## 4. Tech Stack & Rationale

- **Backend: Node.js + Express + MongoDB (Mongoose)**
  - Fast JSON/REST delivery, native optimistic locking (`version` compare-and-swap via `findOneAndUpdate`), flexible nested `PhotoRef` metadata, and append-only `AuditLog` collection.
- **Web Portal: React 18 + TypeScript + Vite + Tailwind CSS**
  - Strongly typed domain models shared conceptually with the backend, responsive enterprise dashboard (KPIs, SVG charts, multi-filter RFI register, edit-lock policy enforcement, Variant D resubmission, CSV/JSON audit export).
- **Mobile App: React Native (Expo SDK 52 / RN 0.76) + TypeScript + `expo-sqlite`**
  - Real native APK/IPA target (not a PWA). Uses `expo-sqlite` for durable offline `local_rfis`, `local_photos`, and `sync_outbox` persistence, `expo-file-system` for storing resized (`1920px`, 80% JPEG) photo files outside SQLite, `expo-location` for GPS coordinates, and `@react-native-community/netinfo` for automatic reconnect sync.

---

## 5. Architecture & Folder Structure

```text
rodic_assignment/
├── docker-compose.yml          # One-command stack (MongoDB + API + Seed + Web Portal)
├── backend/                    # Node.js / Express REST API & Jest integration tests
│   ├── src/controllers/        # RFI, User, and Sync controllers (Variant A/C/D + honest time)
│   ├── src/models/             # Mongoose schemas: User, RFI, AuditLog
│   ├── src/routes/             # /api/v1/users, /api/v1/rfis, /api/v1/sync
│   ├── src/services/           # Cloudinary upload & honestTime working-day/clock validation
│   └── tests/backend.test.js   # Automated workflow, idempotency, and conflict tests
├── frontend/                   # React + Vite Contractor Web Portal (:3001)
│   ├── Dockerfile & nginx.conf
│   └── src/
│       ├── config/, types/, utils/, services/, store/, hooks/
│       └── web/                # Screens, components, routes (Login, Dashboard, RFIs, Create, Detail, Overdue)
└── mobile/                     # React Native (Expo) Field Engineer App
    ├── eas.json                # APK build configuration
    └── src/
        ├── config/, types/, utils/, store/, hooks/, navigation/
        ├── services/           # localDb (SQLite), photoService (1920px resize), syncService, storageService
        └── screens/            # Splash, Login, Home, My RFIs, Details, Inspection, Sync Center, Conflict, Alerts, Profile
```

---

## 6. Data Model & Critical Rules

- **RFI**: `package`, `chainageFrom`, `chainageTo`, `layer` (`Embankment | Subgrade | GSB | WMM | DBM | BC`), `description`, `status` (`Draft → Submitted → Inspected → Approved | Rejected | Closed`), `version`, `resubmissionCount`, `inspectionUuid`, `inspectionUuidHistory[]`, `photos[]`, `gpsLocation`, `phoneTime`, `serverReceiveTime`, `clockOffset`, `lateSync`, `suspiciousClock`, `isOverdue`, `daysOverdue`.
- **AuditLog**: Separate collection (`entityId`, `entityType`, `action`, `changedBy`, `changedAt` immutable, `oldValue`, `newValue`, `field`).
- **Mobile SQLite**: `local_rfis`, `local_photos` (file URIs retained on filesystem, never blobs in DB), and `sync_outbox`.
- **Idempotency**: Every offline inspection carries a permanent `inspectionUuid` and every photo carries a stable `photoId` (`cloudinaryPublicId`); retries return the existing state without creating duplicate inspection records or Cloudinary assets.
- **Offline durability**: Inspection data, photo metadata, and outbox work are committed in one SQLite transaction. Resized photo files stay in app storage and are not deleted while a sync is pending. Sync retries on reconnect and through the Android background-fetch task.
- **Conflict rule**: every offline inspection carries the RFI `version` it was downloaded at. If the server version moved on (contractor edit, another engineer's decision, resubmission), the server flags `conflictDetected` and applies these rules, returning `ruleApplied` so the app shows the engineer what happened:
  1. **Decisions (Variant A)**: a rejection always wins over an approval, whatever order they arrive in. A late approval never overwrites a rejection (`Existing rejection preserved`); a late rejection overrides an approval (`Rejection wins over approval`).
  2. **Contractor edits**: the contractor's edit is kept and the engineer's inspection is applied to the latest version, flagged for review.
  3. **Reassignment**: only the currently assigned engineer can sync; others get HTTP 403 and the item stays in the phone's failed list.
  4. Offline sync can never change contractor-owned fields (package, chainage, layer, description), and a Draft RFI cannot be inspected.
- **Audit**: RFI field changes and offline sync/time flags record the actor, field, old/new values, and server timestamp in the audit collection. Application-level audit update/delete operations are rejected; database administrators with direct collection access remain outside that guarantee.
- **Variants**:
  - **Variant A (Conflict Resolution)**: Rejection always wins over approval, enforced atomically via compare-and-swap on `version`.
  - **Variant C (Overdue Calculation)**: an RFI is overdue when it is not inspected within **2 working days** of submission (same time of day, Sundays and the `holidays` collection skipped; Saturdays count). `daysOverdue` counts working days past the due moment.
  - **Variant D (Resubmissions)**: A rejected RFI can be corrected and resubmitted up to 2 times; the 3rd rejection sets status to `Closed`.
  - The assigned variant was not specified in the request. This codebase currently contains A, C, and D behavior; confirm Rodic's assigned variant before treating this combination as the final assignment policy.

---

## 7. Assumptions

1. **Clock checks**: `suspiciousClock = true` when a signed phone/server time reference shows drift above **30 minutes**, when the inspection's phone time is more than 30 minutes in the future of the server's receive time, or when it is dated more than 30 minutes before the RFI was submitted. Syncs arriving more than **24 hours** after the clock-adjusted `phoneTime` flag `lateSync = true`.
2. **Photo storage**: Photo uploads require `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` in the backend environment. Failed uploads remain retryable; do not treat an inspection as fully synced until its photos are uploaded.
3. **Low storage threshold**: Mobile warns when available device storage drops below **100 MB** while preserving all unsynced inspections and photos.
4. **Sync retries**: network outages, timeouts and 5xx responses keep retrying with backoff for as long as it takes; only API rejections (4xx) stop after 10 attempts and wait for a manual retry in the Sync Center.
5. **Android background recovery**: An Expo native background-fetch task is configured to run after termination/reboot, and pending outbox work also retries on app launch and reconnect. Android controls when background jobs run; a force-stop from system settings blocks background execution until the app is reopened. Validate on a built APK—Expo Go does not provide production background-task behavior.
5. **Push notifications**: Assignment alerts require an EAS native build and valid Expo/FCM credentials configured for the EAS project. Until those credentials are configured and a device token is registered, push delivery is not available.
6. **Offline field test**: Install the preview APK on an Android device, sign in with a real assigned engineer account, enable airplane mode, save one inspection with three photos, force-close and restart the device, then reconnect. Confirm the sync counter clears and the server has one inspection UUID and exactly three photo IDs. Background execution timing and device-specific behavior must be verified on the target phone.

---

## 8. Running Tests & Checks

### Backend Integration Tests (requires MongoDB running locally)
```powershell
Set-Location backend
npm test
```

### Frontend Typecheck & Production Build
```powershell
Set-Location frontend
npm run build
```

### Mobile TypeScript Check
```powershell
Set-Location mobile
npm run typecheck
```

---

## 9. Deploying the Application

One straightforward hosted setup is **MongoDB Atlas + Render + Vercel + EAS**. Deploy the API and web portal first, then build the Android APK with the public API URL.

### 1. Prepare MongoDB Atlas

1. Create a MongoDB Atlas cluster and a database user with access to the application database.
2. Add the API host to Atlas Network Access. For a demo, `0.0.0.0/0` is convenient but broad; restrict it where the host provides stable outbound IPs.
3. Copy the Atlas connection string and replace its database name with `rodic_assignment`. URL-encode any special characters in the database user's password.

### 2. Deploy the API on Render

1. Create a **Web Service** from this Git repository and select **Docker** as the runtime.
2. Set the service root directory to `backend` (the Dockerfile is `backend/Dockerfile`).
3. Add these environment variables in Render's dashboard; do not commit them to the repository:
   - `MONGODB_URI`: the Atlas connection string
   - `JWT_SECRET`: a randomly generated secret with at least 32 characters
   - `NODE_ENV`: `production`
   - `CORS_ORIGIN`: the exact Vercel portal origin, e.g. `https://your-portal.vercel.app` (no trailing slash)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: credentials for durable photo storage
   - `PHOTO_STORAGE_LOCAL_FALLBACK`: `false`
   - Configure Cloudinary credentials as shown above; do not rely on API-container local storage.
4. Leave `PORT` to Render. Set the service health-check path to `/health`.
5. After deploy, confirm `https://rodic-assignment.onrender.com/health` returns HTTP 200 and reports the database as connected.

Use Cloudinary or another durable object store for deployed photos. The API container's local filesystem is not a safe place for uploaded files across restarts or redeploys. Do not run the demo seed in a production database; it creates assignment demo accounts and sample records.

### 3. Deploy the contractor portal on Vercel

1. Import the same Git repository in Vercel and set **Root Directory** to `frontend`.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. The production API URL is set in `frontend/.env.production`. You can deploy without adding a Vercel environment variable; if you set one in Vercel, use `VITE_API_URL=https://rodic-assignment.onrender.com/api/v1`.
4. After Vercel assigns your portal domain, set Render's `CORS_ORIGIN` to that exact origin (no trailing slash), then restart/redeploy the API.

The existing Vercel rewrite serves the single-page app routes. Verify the portal loads and can sign in against the deployed API.

### 4. Build and install the Android APK

1. `mobile/eas.json` configures the public API URL for both `preview` and `production` APK builds. This URL is public; never put API credentials in an `EXPO_PUBLIC_` variable.
2. From `mobile`, run:

   ```powershell
   npx eas-cli login
   npx eas-cli build --platform android --profile preview
   ```

   If prompted to link/configure the project, complete the EAS setup. The `preview` profile produces an installable APK; download it from the build link EAS returns.
3. Configure EAS Android push credentials (FCM) for the project before expecting assignment push notifications.
4. Install the APK on a real Android phone and follow the offline field test in Section 7. Background jobs are OS-scheduled and are not guaranteed to run immediately after reboot or a system force-stop.

For local development, keep using the `.env.example` files as templates. Put actual credentials only in ignored local `.env` files or the hosting providers' environment-variable settings; never paste secret values into source control.
