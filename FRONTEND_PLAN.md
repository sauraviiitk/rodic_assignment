# Frontend Implementation Plan - Assignment 1: Site Inspection Mobile App

## Overview
This document outlines the complete frontend implementation plan for Assignment 1, covering both the mobile engineer app and the web contractor portal. The frontend will connect to the Node.js/Express backend API via REST endpoints.

---

## 1. Features Summary

### Mobile App (Engineer-Facing)
- **Offline-First RFI Management**: Create, view, and edit RFIs offline
- **Camera Integration**: Take photos with the camera, resize before saving
- **GPS Location**: Record and display GPS coordinates at inspection time
- **Decision Workflow**: Approve or reject with reason after inspection
- **Status Flow**: Draft → Submitted → Inspected → Approved/Rejected
- **Conflict Resolution**: Variant A - rejection wins over approval
- **Honest Time Tracking**: Phone clock validation and late sync flagging
- **Auto-Sync**: Background sync when network returns
- **Duplicate Prevention**: UUID-based inspection and photo IDs
- **Low Storage Warning**: Check available space, warn if < 100MB
- **Push Notifications**: FCM for Android, APNs for iOS (new RFI assignments)
- **Overdue Dashboard**: View RFIs overdue per engineer (Variant C working days)
- **Resubmission Workflow**: Max 2 rejections, third closes RFI (Variant D)

### Web Portal (Contractor-Facing)
- **RFI Creation**: Create new RFIs with package, chainage, layer, description, photos
- **RFI List View**: Filter by status, package, engineer assignment
- **RFI Detail View**: Full RFI information with audit trail
- **Overdue Dashboard**: View overdue RFIs per engineer
- **Audit Log Export**: Export complete audit history
- **User Authentication**: Contractor login/register
- **Role-Based Access**: Contractor-specific features only

---

## 2. Folder Structure

```
frontend/
├── package.json
├── tsconfig.json
├── vite.config.js (or webpack.config.js)
├── index.html
├── src/
│   ├── main.tsx (or main.js)
│   ├── App.tsx (or App.js)
│   ├── router.tsx (or routes.js)
│   ├── store/ (Redux or Context API)
│   │   ├── store.ts
│   │   ├── rootReducer.ts
│   │   └── rootSaga.ts (or rootActions.ts)
│   ├── config/
│   │   ├── api.ts          # API base URLs and axios instance
│   │   ├── constants.ts    # API endpoints, feature flags
│   │   └── theme.ts        # Color scheme, typography
│   ├── hooks/
│   │   ├── useAuth.ts      # JWT auth state
│   │   ├── useRFI.ts       # RFI data fetching logic
│   │   ├── useSync.ts      # Offline sync logic (mobile)
│   │   ├── useGPS.ts       # GPS permission and tracking
│   │   └── useStorage.ts   # Local storage management
│   ├── services/
│   │   ├── api.ts          # Axios instance with interceptors
│   │   ├── authService.ts  # Login/register/token refresh
│   │   ├── rfidService.ts  # RFI CRUD operations
│   │   ├── photoService.ts # Photo upload, resize, retry
│   │   ├── notificationService.ts # FCM/APNs setup
│   │   └── honestTimeService.js # Clock validation logic
│   ├── mobile/             # React Native specific (if using RN)
│   │   ├── screens/
│   │   │   ├── HomeScreen.tsx
│   │   │   ├── RFIListScreen.tsx
│   │   │   ├── InspectionScreen.tsx
│   │   │   ├── ConflictScreen.tsx
│   │   │   ├── DashboardScreen.tsx
│   │   │   ├── LoginScreen.tsx
│   │   │   └── SetupScreen.tsx (offline setup)
│   │   ├── components/
│   │   │   ├── RFICard.tsx
│   │   │   ├── PhotoViewer.tsx
│   │   │   ├── DecisionPicker.tsx
│   │   │   ├── GPSStatus.tsx
│   │   │   ├── StatusBanner.tsx
│   │   │   └── ConflictBanner.tsx
│   │   ├── hooks/
│   │   │   ├── useCamera.ts
│   │   │   ├── useLocation.ts
│   │   │   └── useLocalStorage.ts
│   │   └── navigation/
│   │       ├── Navigator.tsx
│   │       ├── StackNavigator.tsx
│   │       └── TabNavigator.tsx (if tabbed interface)
│   ├── web/                # Web portal specific
│   │   ├── screens/
│   │   │   ├── LoginScreen.tsx
│   │   │   ├── DashboardScreen.tsx
│   │   │   ├── CreateRFIScreen.tsx
│   │   │   ├── RFIListScreen.tsx
│   │   │   ├── RFIDetailScreen.tsx
│   │   │   └── OverdueDashboard.tsx
│   │   ├── components/
│   │   │   ├── NavBar.tsx
│   │   │   ├── RFIForm.tsx
│   │   │   ├── PhotoUploader.tsx
│   │   │   ├── StatusBadge.tsx
│   │   │   └── AuditLogViewer.tsx
│   │   ├── hooks/
│   │   │   ├── useRFIFilter.ts
│   │   │   └── useOverdueCalculation.ts
│   │   └── routes/
│   │       ├── privateRoutes.tsx
│   │       └── publicRoutes.tsx
│   ├── types/
│   │   ├── index.ts        # Global type definitions
│   │   ├── rfiTypes.ts     # RFI interface types
│   │   ├── userTypes.ts    # User/auth types
│   │   ├── apiTypes.ts     # API response types
│   │   └── enumTypes.ts    # Status, layer, decision enums
│   ├── utils/
│   │   ├── format.ts       # Date/number formatting
│   │   ├── validate.ts     # Form validation
│   │   ├── encrypt.ts      # Token storage encryption
│   │   ├── timezone.ts     # Timezone handling
│   │   └── cloudinary.ts   # Cloudinary URL generation
│   └── styles/
│       ├── theme.js        # Material theme or CSS variables
│       ├── global.css      # Global styles
│       ├── mobile/         # Mobile-specific styles
│       └── web/            # Web-specific styles
├── android/                # Native Android folder (if using React Native)
│   ├── app/
│   ├── build.gradle
│   ├── settings.gradle
│   └── ...
├── ios/                    # Native iOS folder (if using React Native)
│   ├── App.xcworkspace
│   ├── Podfile
│   └── ...
└── .env.example          # Environment variables (API URL, etc.)
```

---

## 3. API Connection Logic

### Base API Configuration (`src/config/api.ts`)

```javascript
import axios from 'axios';

const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api/v1',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
);

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    const token = JSON.parse(localStorage.getItem('user')?.token || '{}');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired - refresh or logout
      // navigate('/login');
    }
    return Promise.reject(error);
  }
);

export default api;
```

### RFI Service (`src/services/rfidService.ts`)

```javascript
import api from '../config/api';

// RFI CRUD
export const createRFI = async (rfiData) => {
  const response = await api.post('/rfis', rfiData);
  return response.data;
};

export const getRFIs = async (filters = {}) => {
  const response = await api.get('/rfis', { params: filters });
  return response.data;
};

export const getRFI = async (id) => {
  const response = await api.get(`/rfis/${id}`);
  return response.data;
};

export const updateRFI = async (id, updates) => {
  const response = await api.patch(`/rfis/${id}`, updates);
  return response.data;
};

export const inspectRFI = async (id, decision, reason, photoUuids) => {
  const response = await api.post(`/rfis/${id}/inspect`, {
    decision,
    reason,
    phoneTime: new Date(),
    inspectionUuid: Date.now().toString(),
    photoUuids,
  });
  return response.data;
};

export const approveRFI = async (id) => {
  const response = await api.post(`/rfis/${id}/approve`);
  return response.data;
};

export const rejectRFI = async (id, reason) => {
  const response = await api.post(`/rfis/${id}/reject`, { reason });
  return response.data;
};

export const syncRFI = async (payload) => {
  const response = await api.post(`/rfis/${payload.rfiId}/sync`, payload);
  return response.data;
};
```

### Auth Service (`src/services/authService.ts`)

```javascript
import api from '../config/api';

export const login = async (email, password) => {
  const response = await api.post('/users/login', { email, password });
  const { user, token } = response.data;
  localStorage.setItem('user', JSON.stringify({ user, token }));
  return { user, token };
};

export const register = async (name, email, role) => {
  const response = await api.post('/users/register', { name, email, role });
  return response.data;
};

export const getCurrentUser = () => {
  return JSON.parse(localStorage.getItem('user'));
};

export const logout = () => {
  localStorage.removeItem('user');
  // navigate('/login');
};
```

### Honest Time Service (`src/utils/honestTime.js`)

```javascript
import RFI from '../types/rfiTypes';

// Calculate working days (Variant C)
export const calculateWorkingDays = (start, end, holidays = []) => {
  // ... implementation from backend service
};

// Check phone clock validity
export const checkClockValidity = (phoneTime, serverReceiveTime, clockOffset) => {
  const offsetMinutes = Math.abs(clockOffset || 0);
  return {
    phoneClockWrong: offsetMinutes > 30,
    lateSync: phoneTime + 24 * 60 * 60 * 1000 < serverReceiveTime,
  };
};

// Calculate overdue status
export const isOverdue = (submittedAt, inspectedAt) => {
  if (!inspectedAt) {
    const hoursSinceSubmission = (new Date() - new Date(submittedAt)) / (1000 * 60 * 60);
    return hoursSinceSubmission > 48;
  }
  const hoursDiff = (new Date(inspectedAt) - new Date(submittedAt)) / (1000 * 60 * 60);
  return hoursDiff > 48;
};
```

---

## 4. Mobile App Screen Logic

### LoginScreen (`src/mobile/screens/LoginScreen.tsx`)
- **Features**: Email/password fields, login button, forgot password link
- **Logic**:
  - On submit: `authService.login()` → store user token → navigate to SetupScreen
  - Error handling: Invalid credentials, show error banner

### SetupScreen (`src/mobile/screens/SetupScreen.tsx`)
- **Features**: 
  - Select role (Contractor/Engineer)
  - Enter RFI assignments (engineer IDs)
  - Initialize offline database
  - Grant camera/GPS permissions
- **Logic**:
  - Save role to localStorage
  - Initialize SQLite/localDb with schema
  - Request permissions: CAMERA, LOCATION, EXTERNAL_STORAGE
  - Fetch user's assigned RFIs from API: `GET /api/v1/rfis?assignedEngineerId=${userId}`
  - Navigate to HomeScreen

### HomeScreen (`src/mobile/screens/HomeScreen.tsx`)
- **Features**:
  - RFI list with status badges
  - Offline indicator (green when online, gray when offline)
  - Sync button to manually trigger sync
  - Bottom counter: "X items waiting to sync"
- **Logic**:
  - Fetch RFIs on mount: `rfidService.getRFIs({ status: 'Submitted', assignedEngineerId: user.id })`
  - Setup Background Sync (Problem 4): WorkManager for Android, Background Tasks for iOS
  - Listen for network state changes
  - On network restore: auto-trigger sync
  - Pull-to-refresh to manual sync

### RFIListScreen (`src/mobile/screens/RFIListScreen.tsx`)
- **Features**:
  - List of assigned RFIs with status, package, chainage
  - Filter buttons: All / Draft / Submitted / Inspected / Approved / Rejected
  - Pull-to-refresh
  - Swipe actions: View details, Sync
- **Logic**:
  - Fetch RFIs based on filter
  - Each list item shows: package, chainageFrom-to, layer, status badge
  - On press: navigate to InspectionScreen
  - On sync action: `rfidService.syncRFI(rfiId)`

### InspectionScreen (`src/mobile/screens/InspectionScreen.tsx`)
- **Features** (Problem 1, 3, 4 critical):
  - Camera button → take photo → resize to 1920px → save locally
  - GPS location fetch (with accuracy info)
  - Decision picker: Approve / Reject
  - Reason text area
  - Photo preview gallery (max 3 photos)
  - Save inspection button
- **Logic**:
  1. On mount: fetch RFI details: `rfidService.getRFI(rfiId)`
  2. Camera action: `Camera.takePicture()` → resize using `Sharp` or expo-image-manipulator
  3. Save photo to local path: `/phone/photos/${rfiId}_${uuid}.jpg`
  4. Record GPS: `Permissions.getCurrentPositionAsync({ accuracy: 'high' })`
  5. On Save Press:
     - Create inspection UUID: `const uuid = 'insp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)`
     - Call `rfidService.inspectRFI(rfiId, decision, reason, [photoUuids])`
     - If success: navigate back, show success banner
     - If conflict detected: show ConflictBanner with Variant A resolution

### ConflictScreen (`src/mobile/screens/ConflictScreen.tsx`)
- **Features**:
  - Display conflict banner: "Conflict resolved: rejection takes precedence over approval"
  - Show what happened: previous approval removed, rejection applied
  - Button: "View Audit" → navigate to audit log
  - Button: "Continue Inspection"
- **Logic**:
  - Receive conflict data from sync response
  - Update UI state: `conflictDetected: true`, `ruleApplied: 'Variant A'`
  - Update RFI status from sync result
  - Add audit entry locally

### DashboardScreen (`src/mobile/screens/DashboardScreen.tsx`)
- **Features**:
  - List of overdue RFIs per engineer
  - Working days count (Variant C)
  - Holiday exclusion info
  - Export audit log button
- **Logic**:
  - Fetch overdue RFIs: `rfidService.getRFIs({ isOverdue: true })`
  - Calculate working days using `utils.calculateWorkingDays()`
  - Display: "RFI #123 - Overdue 2 working days (submitted Mon, not inspected)"
  - On export: call `API /audit-export` or download .json/.csv

---

## 5. Web Portal Screen Logic

### LoginScreen (`src/web/screens/LoginScreen.tsx`)
- **Features**: Contractor login form
- **Logic**: `authService.login()` → navigate to Dashboard

### DashboardScreen (`src/web/screens/DashboardScreen.tsx`)
- **Features**:
  - Overview stats: Total RFIs, Overdue count, Pending inspections
  - RFI list with filters (status, package, engineer)
  - Overdue chart (Chart.js)
  - Export audit log button
- **Logic**:
  - Fetch stats: `api.get('/rfis/stats')` (backend endpoint)
  - Fetch RFIs: `api.get('/rfis')` with filters
  - Calculate overdue using same logic as mobile: `utils.isOverdue()`
  - Chart data: overdue RFIs per engineer

### CreateRFIScreen (`src/web/screens/CreateRFIScreen.tsx`)
- **Features**:
  - Form: package, chainageFrom, chainageTo, layer (select), description, photos
  - Photo upload: camera roll or take new photo
  - Auto-resize to 1920px before upload
  - Submit RFI button
- **Logic**:
  - On photo select: `photoService.uploadPhoto(file)` → returns photo UUID + URL
  - On submit: `rfidService.createRFI(formData)`
  - Show success: "RFI created. RFI #XX assigned to all engineers."
  - Navigate to RFI detail

### RFIListScreen (`src/web/screens/RFIListScreen.tsx`)
- **Features**:
  - Filter: status, package, engineer, overdue
  - Search by RFI ID or description
  - Bulk actions: assign engineer, view audit
- **Logic**:
  - Fetch: `api.get('/rfis', { params: filters })`
  - Each row: RFI ID, package, chainage, layer, status, assigned engineer
  - On row press: navigate to RFIDetailScreen

### RFIDetailScreen (`src/web/screens/RFIDetailScreen.tsx`)
- **Features**:
  - Full RFI information
  - Audit trail expandable section
  - Photo gallery (thumbnails with hover zoom)
  - Engineer assignment editor
  - Status change (Draft → Submitted → Inspected)
  - Delete RFI (admin only)
- **Logic**:
  - Fetch: `api.get(`/rfis/${id}`)`
  - Expand audit: `api.get(`/audit-logs?entityId=${id}&entityType=RFI`)`
  - Photos: map `photo.url` thumbnails
  - Status chip: color-coded (Draft=gray, Submitted=yellow, Inspected=blue, Approved=green, Rejected=red)

---

## 6. State Management & Persistence

### Redux/Context Store (`src/store/`)

```javascript
// Core state slices
const initialState = {
  user: null,
  rfis: [],
  currentRFI: null,
  isOnline: navigator.onLine,
  pendingSync: [],
  isLoading: false,
  error: null,
};

// Actions
// - setUser: login/logout
// - setRFIs: fetch and store RFIs
// - setCurrentRFI: select RFI detail
// - addRFI: add new RFI to state
// - updateRFI: update RFI in state (after sync)
// - setOnlineStatus: toggle online/offline
// - addPendingSync: add sync task when offline
// - clearPendingSync: clear after successful sync
```

### Local Storage (Mobile)
- **user token**: `localStorage.getItem('user')`
- **RFIDraft**: offline-created RFIs pending sync
- **photo queue**: array of { uri, uuid, status }
- ** offline RFI IDs**: set of RFI IDs user has loaded offline
- **lastSync**: timestamp of last successful sync

### SQLite/LocalForage (Mobile only)
- **Schema** (Problem 8): local_rfis, local_photos, sync_outbox tables
- **Persistence**: AsyncStorage or SQLite via expo-sqlite
- **Sync state**: lastSyncAttempt, pendingChanges count

---

## 6. Offline-First Strategy

### When Online
1. Fetch RFIs from API
2. Store in local DB
3. Set `isOnline = true`
4. Trigger any pending syncs

### When Offline
1. Show offline banner
2. RFIs already loaded from local DB
3. Allow engineer to:
   - View RFI details
   - Take photos (save to local path)
   - Record GPS
   - Make decision (Approved/Rejected with reason)
   - Save inspection locally
4. Add to `pendingSync` array

### When Network Restores
1. `navigator.onLine` event fires
2. Show "Syncing..." banner
3. For each pending sync:
   - Call `rfidService.syncRFI(payload)`
   - On success: remove from pendingSync, update local DB
   - On failure: keep in pendingSync, increment retryCount
   - After 3 failures: show alert, offer manual retry

---

## 7. Photo Upload Logic

### Before Upload (Mobile)
1. User takes photo → `Camera.takePictureAsync()`
2. Resize: use Sharp library or expo-image-manipulator
   - Max width: 1920px
   - Quality: 80% JPEG
   - Maintain aspect ratio
3. Generate UUID: `const uuid = 'photo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)`
4. Save to local path: `/DonationApp/Photos/${uuid}.jpg`
5. Create photo object:
   ```javascript
   {
     id: uuid,
     originalPath: `/phone/photos/${uuid}.jpg`,
     cloudinaryPublicId: uuid, // same UUID for duplicate prevention
     uploadStatus: 'pending',
     uploadAttempts: 0,
   }
   ```

### Upload Process
1. Call `photoService.uploadPhoto(photo)`
2. Axios upload to Cloudinary:
   ```javascript
   const formData = new FormData();
   formData.append('file', {
     uri: photo.originalPath,
     type: 'image/jpeg',
     name: `${uuid}.jpg`,
   });
   formData.append('upload_preset', 'rodic_assignment');
   ```
3. Server returns: `{ secure_url, public_id: uuid }`
4. Update photo object:
   ```javascript
   {
     ...photo,
     url: secure_url,
     cloudinaryPublicId: uuid,
     uploadStatus: 'success',
   }
   ```
5. Call `rfidService.syncRFI()` with photoUuids

### If Upload Fails
1. `photo.uploadAttempts += 1`
2. If `attempts < 3`: schedule retry in 5 minutes
3. If `attempts >= 3`: 
   - Set `uploadStatus: 'failed'`
   - Show alert: "Photo upload failed 3 times. Retry manually?"
   - Option to retry or skip

### On Successful Sync
1. Original photo on device can be deleted (free storage)
2. Keep only thumbnail cache
3. Update local DB: remove photo entry or mark synced
4. Show success: "3 photos uploaded successfully"

---

## 8. Connection Flow: Mobile → Backend

### 1. RFI Creation (Contractor)
```
Mobile: CreateRFIScreen
  → api.post('/rfis', formData)
  → Backend: RFI model create()
  → MongoDB: new RFI document
  → Response: RFI with _id, inspectionUuid
  → Mobile: navigate to Home, show success
```

### 2. RFI Assignment
```
Mobile: HomeScreen (engineer view)
  → api.get('/rfis?assignedEngineerId=${engineerId}')
  → Backend: find RFIs with matching assignedEngineer
  → Mobile: list of assigned RFIs
  → Engineer taps RFI → InspectionScreen
```

### 3. Inspection (Engineer - Offline)
```
InspectionScreen
  → Take photo → resize → save locally → create photo UUID
  → Record GPS
  → Press "Save Inspection"
  → rfidService.inspectRFI(rfiId, decision, reason, photoUuids)
    → api.post('/rfis/${rfiId}/inspect', payload)
    → Backend: check inspectionUuid (Problem 1)
      → If exists: return existing RFI state (idempotent)
      → If new: validate honest time (Problem 3)
      → Apply Variant A conflict rule (Problem 2)
      → Save RFI with decision, GPS, photos
      → Add audit_log entry (Problem 5)
      → Calculate isOverdue (Problem 6)
      → Return updated RFI
    → Mobile: 
      → If idempotent: show "Sync completed (no duplicate)"
      → If new: show "Inspection saved"
      → Navigate back, refresh RFI list
```

### 4. Sync When Network Restores
```
Mobile (online)
  → pendingSync array has items from offline work
  → Manual or auto-trigger sync
  → For each item:
    → rfidService.syncRFI(payload)
    → Backend: check version, conflicts, idempotency
    → Return updated RFI state
    → Mobile: update local DB, remove from pendingSync
```

### 5. Conflict Resolution
```
Scenario: Engineer rejects offline → Contractor approves online
  → Engineer: rfidService.inspectRFI(rfiId, {action: 'reject'}, reason, photos)
    → Backend: new inspectionUuid → save rejection
    → RFI: decision='Rejected', status='Rejected', version=2
    
  → Contractor: rfidService.approveRFI(rfiId) 
    → Backend: findOneAndUpdate with version check
    → Variant A: rejection exists → reject the approval
    → Return: { conflict: true, ruleApplied: 'Variant A' }
    → Mobile: show ConflictBanner
```

---

## 9. Environment Variables (.env.example)

```
# API Configuration
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1
# For production: EXPO_PUBLIC_API_URL=https://your-api-domain.com/api/v1

# Feature Flags
FEATURE_Variant_A=true
FEATURE_Variant_C_overdue=true
FEATURE_OfflineSync=true
FEATURE_LowStorageWarning=true
FEATURE_PushNotifications=false (development)

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# App
APP_NAME=Rodic Inspection App
APP_VERSION=1.0.0
```

---

## 9. Backend ↔ Frontend API Reference Summary

| Frontend Action | Backend Endpoint | Method | Body Requirements | Response |
|-----------------|------------------|--------|-------------------|----------|
| Login | `/users/login` | POST | `{ email, password }` | `{ user, token }` |
| Register | `/users/register` | POST | `{ name, email, role }` | `{ user, token }` |
| Get RFIs | `/rfis` | GET | `{ status?, package?, assignedEngineerId? }` | `{ rfis, count }` |
| Get RFI Detail | `/rfis/:id` | GET | - | `{ rfi with photos, decision, GPS, auditRefs }` |
| Create RFI | `/rfis` | POST | `{ package, chainageFrom, chainageTo, layer, description, photoUuids[] }` | `{ rfi, inspectionUuid }` |
| Inspect RFI | `/rfis/:id/inspect` | POST | `{ decision, reason, phoneTime, inspectionUuid, photoUuids }` | `{ rfi, conflictDetected, ruleApplied }` |
| Approve RFI | `/rfis/:id/approve` | POST | - | `{ rfi, conflictDetected?, ruleApplied? }` |
| Reject RFI | `/rfis/:id/reject` | POST | `{ reason }` | `{ rfi, resubmissionCount }` |
| Sync RFI | `/rfis/:id/sync` | POST | `{ inspectionUuid, localVersion, localDecision, phoneTime, photoUuids, changes }` | `{ rfi, conflictDetected, idempotent, ruleApplied, newPhotosAdded }` |

---

## 10. Data Flow Diagrams

### RFI Creation Flow
```
Contractor Web
    │
    └── POST /rfis
        │
        ├────► Backend (MongoDB)
        │        └── RFI document (with inspectionUuid)
        │
        └────► Response (RFI + inspectionUuid)
                │
                └────► Mobile App (Engineer)
                        │
                        └── RFI listed in HomeScreen
                                │
                                └── Engineer taps → InspectionScreen
                                        │
                                        └── (Offline/Online) → Inspect RFI
                                                │
                                                └── POST /rfis/:id/inspect
                                                        │
                                                        └────► Backend (variant A logic, honest time, audit)
                                                                │
                                                                └────► Mobile (success/conflict banner)
```

### Offline Sync Flow
```
Mobile (offline work)
    │
    └── RFI edited, photos taken, decision made
        │
        └── Add to pendingSync array
                │
                └── (Network restores)
                        │
                        └── Auto-trigger sync
                                │
                                └── For each pending item:
                                        │
                                        └── POST /rfis/:id/sync
                                                │
                                                ├────► Backend (check inspectionUuid → idempotent)
                                                │        └── If exists: return existing state
                                                │        If new: check version → conflict → Variant A
                                                │        Calculate honest time → flag
                                                │        Add audit_log entry
                                                │        Calculate isOverdue
                                                │
                                                └────► Mobile (update UI, remove from pendingSync)
```

### Conflict Resolution Flow
```
Engineer (offline)              Contractor (online)
    │                              │
    └── POST /inspect → rejection │
                                │
                                └────► Backend: save rejection, version=2
                                        │
                                        └────► Mobile: RFI status=Rejected
                                                
                                │
                                └────► Contractor: POST /approve
                                        │
                                        └────► Backend: Variant A check
                                                │
                                                ├────► rejection exists → reject approval
                                                │
                                                └────► Return: { conflict: true, rule: 'Variant A' }
                                                        │
                                                        └────► Mobile: show ConflictBanner
                                                                │
                                                                └────► Engineer/Contractor sees: "Conflict resolved: rejection takes precedence"
```

---

## 11. Checklist for Frontend Implementation

- [ ] Set up React Native / Web project with Router
- [ ] Configure axios instance with interceptors (Problem 1, 3)
- [ ] Implement auth flow (login/register/token storage)
- [ ] Create API services (RFI CRUD, sync, auth)
- [ ] Design all mobile screens (Login, Setup, Home, RFIList, Inspection, Conflict, Dashboard)
- [ ] Design all web screens (Login, Dashboard, CreateRFI, RFIList, RFIDetail)
- [ ] Implement camera integration with resize (1920px max)
- [ ] Implement GPS permission and tracking
- [ ] Implement local storage/SQLite for offline (Problem 8)
- [ ] Implement pending sync queue with retry (Problem 4)
- [ ] Implement UUID-based idempotent uploads (Problem 1)
- [ ] Implement photo upload with Cloudinary (Problem 1)
- [ ] Implement Variant A conflict resolution (Problem 2)
- [ ] Implement honest time clock validation (Problem 3)
- [ ] Implement 48-hour overdue calculation (Problem 6)
- [ ] Implement low-storage warning (< 100MB) (Problem 7)
- [ ] Implement rejected RFI resubmission workflow (Variant D)
- [ ] Implement audit log display
- [ ] Implement push notification setup (FCM/APNs)
- [ ] Test all scenarios: online, offline, restart, conflict, duplicate sync
- [ ] Write unit tests for utils (honest time, overdue calc)
- [ ] Write integration tests for API connections
- [ ] Update .env.example with correct values
- [ ] Document API connections in README

---

## 11. Connection Diagrams Summary

### Mobile ↔ Backend Connection Points

| Point | Direction | Data Flow | Problem Addressed |
|-------|-----------|-----------|-------------------|
| `/users/login` | Mobile → Backend | auth credentials → token | Authentication |
| `/rfis` | Backend → Mobile | RFI list → UI | RFI listing |
| `/rfis/:id` | Backend → Mobile | RFI detail → InspectionScreen | RFI detail view |
| `/rfis/:id/inspect` | Mobile → Backend | inspection data → server save | Problem 1 (idempotent), Problem 2 (Variant A), Problem 3 (honest time), Problem 5 (audit), Problem 6 (overdue) |
| `/rfis/:id/sync` | Mobile → Backend | pending sync data → server reconcile | Problem 1 (duplicate prevention), Problem 4 (background sync) |
| `/rfis/:id/approve` | Mobile/Backend | approval action → server | Problem 2 (Variant A conflict) |
| `/rfis/:id/reject` | Mobile/Backend | rejection action → server | Problem 2 (Variant A), Problem 6 (overdue indirectly) |

### Web ↔ Backend Connection Points

| Point | Direction | Data Flow | Purpose |
|-------|-----------|-----------|---------|
| `/rfis` | Backend → Web | RFI list → dashboard/listing | Contractor overview |
| `/rfis/:id` | Backend → Web | RFI detail → RFIDetailScreen | Full RFI information |
| `/rfis` | Contractor → Backend | create new RFI → server store | RFI creation |
| `/audit-logs` | Backend → Web | audit entries → audit trail display | Compliance/audit |
| `/users/login` | Contractor → Backend | credentials → authentication | Access control |

---

This plan provides a complete roadmap for implementing the frontend portion of Assignment 1, with detailed API connections, offline strategies, and all the critical problem solutions from the assignment requirements.