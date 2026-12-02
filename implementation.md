# Full Stack Developer Case Study - Assignment 1: Implementation Plan (Revised)

## Assignment 1: Site Inspection Mobile App (Offline-First)

### Overview
Build an offline-first mobile app for engineers to inspect at remote sites with no mobile signal, plus a web portal for contractors to raise inspection requests. Both share a common backend. The app must work completely offline, sync when network returns, handle conflicts gracefully, and maintain an audit trail.

**Chosen Variant: A** — On a conflict, a rejection always wins over an approval, whatever the order.

> **Implementation status:** This document is the assignment target, not proof that every listed requirement is present. The runnable backend has been verified for its core RFI workflow, authentication, synchronization, photo retry tracking, audit entries, and Docker startup. The mobile app, web portal, durable mobile outbox/background workers, push notifications, low-storage detection, database-level audit permissions, and 90-day audit archival are not implemented in this workspace. See [README.md](./README.md) for running and test instructions.

---

## 1. Data Model (MongoDB) - Revised

### RFI Collection
```typescript
interface RFI {
  _id: ObjectId;
  package: string;                    // Contract/package name
  chainageFrom: number;               // in km (e.g., 12.3)
  chainageTo: number;                 // in km
  layer: 'Embankment' | 'Subgrade' | 'GSB' | 'WMM' | 'DBM' | 'BC';
  description: string;
  status: 'Draft' | 'Submitted' | 'Inspected' | 'Approved' | 'Rejected';
  contractorId: ObjectId;             // Who created it
  assignedEngineerId: ObjectId;       // Who it's assigned to
  photos: PhotoRef[];                   // References to stored photos
  gpsLocation?: { lat: number; lng: number };
  decision?: 'Approved' | 'Rejected';
  decisionReason?: string;
  decidedBy?: ObjectId;
  decidedAt?: Date;
  submittedAt: Date;
  inspectedAt?: Date;
  createdAt: Date;
  updatedAt: Date;

  // === PROBLEM 1: Idempotent Uploads ===
  // Permanent UUID assigned on phone, never changes
  inspectionUuid: string;               // e.g., "insp_20241202_abc123"
  inspectionUuidHistory: string[];       // prior UUIDs retained across resubmissions
  version: number;                      // Optimistic locking version (for conflicts)
  resubmissionCount: number;            // Variant D: max 2 rejections

  // === PROBLEM 5: Audit Trail (separate collection) ===
  // Audit references
  auditEntryCount: number;              // Total audit entries created
  auditLogRefs: ObjectId[];             // IDs of entries in audit_logs collection

  // === PROBLEM 6: Overdue calculation ===
  isOverdue: boolean;                   // True if not inspected within 48 hours
  daysOverdue: number;                  // Count of working days overdue

  // Audit trail (reference only - actual entries in separate collection)
  auditLogRefs: ObjectId[];             // IDs of entries in audit_logs collection
}
```

### PhotoRef Interface
```typescript
interface PhotoRef {
  id: string;                         // UUID - permanent photo identifier
  url: string;                        // Thumbnail/resized URL (from Cloudinary)
  originalPath: string;               // Path on phone (local file system) - NOT stored in DB long-term
  capturedAt: Date;
  gps?: { lat: number; lng: number };
  size: { width: number; height: number; bytes: number };
  uploadStatus: 'pending' | 'success' | 'failed';  // upload tracking
  uploadAttempts: number;              // Retry counter
  cloudinaryPublicId: string;          // UUID on Cloudinary
}
```

### User Interface
```typescript
interface User {
  _id: ObjectId;
  name: string;
  role: 'contractor' | 'engineer';
  email: string;
  phone?: string;
  pushToken?: string;                  // For push notifications
}
```

---

## 2. Backend API (Node.js + Express) - Revised

### Base URL: `api/v1/`

#### RFI Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/rfis` | Contractor creates new RFI (Draft status). RFI can be edited until inspection starts. |
| `GET` | `/rfis` | List RFIs (filter by status, package, engineer, assignedEngineerId) |
| `GET` | `/rfis/:id` | Get single RFI with full details including photos, decision, GPS, and audit entries |
| `PATCH` | `/rfis/:id` | Contractor edits package, chainage, layer, or description before inspection. |
| `POST` | `/rfis/:id/submit` | Contractor submits a draft RFI. |
| `POST` | `/rfis/:id/inspect` | Engineer marks a submitted RFI inspected and saves GPS/photo metadata. |
| `POST` | `/rfis/:id/photos` | Engineer uploads a JPEG/PNG photo (Cloudinary configured), tracked with a stable photo ID and bounded retries. |
| `POST` | `/rfis/:id/approve` | Approve RFI. **Variant A conflict rule**: rejection cannot be overridden by approval. |
| `POST` | `/rfis/:id/reject` | Reject RFI (reason required). The third rejection closes it. |
| `POST` | `/rfis/:id/resubmit` | Contractor resubmits a rejected RFI; allowed at most twice. |
| `POST` | `/rfis/:id/sync` | **Idempotent sync endpoint**. Receives inspectionUuid and photoUuids; checks for duplicates before creating. Returns existing result if duplicate. |

#### User Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/users/register` | Register a contractor with email/password; engineer registration requires an administrator key. |
| `POST` | `/users/login` | Authenticate with email/password |
| `GET` | `/users/me` | Get current user profile (protected) |

---

## 3. Sync & Conflict Resolution Strategy - Revised

### Offline Workflow
1. **Local save**: Engineer makes changes on phone → saved locally with `inspectionUuid` and `localDecision`
2. **Network returns**: App connects → initiates auto-sync (Background WorkManager on Android, Background Tasks on iOS)
3. **Sync request**: App sends `inspectionUuid`, `localVersion`, `localDecision`, changed fields, `phoneTime`, trusted phone/server-time references, and `photoUuids` to server
4. **Server comparison**: 
   - Check if `inspectionUuid` already exists → idempotent return
   - If new: check `localVersion` vs server `version`
   - Check for duplicate photos by UUID

### Idempotent Uploads (Problem 1 Solution)
**Give every inspection a permanent UUID on the phone:**

```javascript
// Phone side - when engineer creates inspection
const inspection = {
  id: "inspection-uuid-123",           // Permanent UUID
  rfiId: "rfi-101",
  status: "pending", 
  photos: []
};

// Server side - unique constraint + duplicate check
// MongoDB schema: inspectionUuid: { type: String, unique: true }
// On sync:
const existing = await RFI.findOne({ inspectionUuid: localInspectionUuid });
if (existing) {
  // Return existing result - no duplicate created
  return { conflict: false, rfi: existing, idempotent: true };
}
// Otherwise, create new inspection
```

**Do the same for photos using unique photo IDs and upload tracking:**
- Each photo gets UUID: `photo-uuid-456`
- Cloudinary uses same UUID as `public_id`
- Server checks for existing `cloudinaryPublicId` before upload
- Upload status tracked: `pending` → `success` → `failed` (with retry count)

**Use both:**
- **Idempotency keys** for duplicate prevention (Problem 1)
- **Version numbers** for conflict detection (Variant A - Problem 2)
- These solve two different problems

### Variant A Conflict Rule (Problem 2 Solution)
**Rejection always wins over approval, regardless of which action arrives first.**

```
Engineer	Contractor	Final server result
Approve	Reject	Rejected
Reject	Approve	Rejected  
Approve	Approve	Approved
Reject	Reject	Rejected
```

**Implementation with atomic database transaction:**

```javascript
// Use MongoDB findOneAndUpdate with condition - read-then-save is NOT safe
const updated = await RFI.findOneAndUpdate(
  { _id: rfiId, version: serverVersion },  // Condition: only if version hasn't changed
  { 
    $set: { newChanges },
    $inc: { version: 1 }  // Atomic increment
  },
  { new: true, upsert: false }
);

// If version changed (someone else modified), findOneAndUpdate returns null
// Retry with current version, or apply conflict resolution
```

**The server must apply this rule regardless of upload order.** Use MongoDB transactions or compare-and-swap logic:

```javascript
// Atomic conflict resolution
const session = await mongoose.startSession();
session.startTransaction();

const rfi = await RFI.findById(rfiId).session(session);

if (localDecision.action === 'reject') {
  // Rejection wins - always
  rfi.decision = 'Rejected';
  rfi.decisionReason = localDecision.reason;
  rfi.status = 'Rejected';
} else if (localDecision.action === 'approve' && rfi.decision === 'Rejected') {
  // Contractor tried to approve while rejection exists - rejection wins
  // Do NOT update decision/status; keep existing rejection
  // But log the conflict attempt
  await session.abortTransaction();
  return { conflict: true, rule: 'Variant A: rejection wins', existingDecision: 'Rejected' };
} else if (localDecision.action === 'approve') {
  // No existing rejection, apply approval
  rfi.decision = 'Approved';
  rfi.decisionReason = localDecision.reason;
  rfi.status = 'Approved';
}

rfi.version += 1;
await rfi.save({ session });
await session.commitTransaction();
return { conflict: false, rfi };
```

**Existing conflict test also needs rewriting:** Test the actual sync service, not direct DB updates.

### Phone Timestamp Validation (Problem 3 Solution)
**Better approach with trusted server-time reference:**

```
Current approach (unreliable):
  phoneOffset = phoneTime - serverReceiveTime
  // This fails because serverReceiveTime may be hours later (offline)

New approach:
1. When phone last connects, record trusted server-time reference
2. Record the phone's time at that synchronization
3. During offline inspection, record the phone timestamp  
4. Compare the phone clock against the trusted time reference, accounting for elapsed time
5. When syncing, calculate the delay between inspection time and server receive time
6. Flag suspicious clock differences and delays >24 hours

Keep these fields separately:
{
  phoneTime: "...",              // When engineer clicked "save" on phone
  serverReceiveTime: "...",      // When sync arrived at server
  clockOffset: "...",            // Trusted offset from last sync
  lateSync: false,               // True if sync >24h after inspection
  suspiciousClock: false         // True if |clockOffset| > 30min from trusted reference
}
```

**Document 30-minute threshold as assumption** since assignment doesn't specify exact threshold.

### Background Synchronization (Problem 4 Solution)
**Android WorkManager with precise configuration:**

```
- Network connectivity constraints
- Persistent pending-sync records
- Retry/backoff policies (exponential backoff)
- Worker that uploads pending inspections and photos
- Automatic recovery after device restart

Important: Android does NOT guarantee execution immediately after a force-stop.
Background jobs generally resume only after user launches app again.

Critical: Retain local files until server confirms successful upload.

For the panel demonstration:
- Test actual process death and device restart
- Document Android force-stop limitations honestly
- Show that sync resumes on next app launch
```

**Local file retention**: Save photos to filesystem first, then commit paths to SQLite. If app crashes halfway, recover or clean up incomplete operations without losing saved inspection.

**SQLite schema (Problem 8):**

```
Table: local_rfis
  - id PRIMARY KEY
  - rfiId
  - package
  - chainageFrom, chainageTo
  - layer
  - description
  - status
  - inspectorId
  - inspectionUuid
  - phoneTime
  - serverReceiveTime
  - syncStatus: 'pending' | 'syncing' | 'success' | 'failed'

Table: local_photos
  - id PRIMARY KEY
  - inspectionId
  - filePath (on device)
  - cloudinaryPublicId
  - uploadStatus: 'pending' | 'success' | 'failed'
  - uploadAttempts
  - checksum (for duplicate detection)

Table: sync_outbox
  - id PRIMARY KEY
  - rfiId
  - operation: 'create' | 'update' | 'inspect' | 'approve' | 'reject'
  - payload (JSON)
  - status: 'pending' | 'in_progress' | 'success' | 'failed'
  - retryCount
  - createdAt
  - completedAt

Table: sync_history
  - id PRIMARY KEY
  - rfiId
  - operation
  - success: boolean
  - errorMessage
  - durationMs
  - createdAt
  - completedAt

Table: local_conflicts
  - rfiId
  - localVersion
  - serverVersion
  - resolvedAt
```

**Transactional save**: Save inspection data and its photo references transactionally. Save photos to filesystem first, then commit their paths and inspection data to SQLite. If app crashes halfway, recover or clean up incomplete operations without losing a saved inspection.

**Also, use per-photo upload status, file checksums and stable IDs. A UUID filename alone does not guarantee duplicate prevention.**

### Audit Trail (Problem 5 Solution)
**Create separate append-only collection:**

```
audit_logs collection:
  - id: ObjectId
  - entityId: ObjectId     // RFI ID or inspection ID
  - entityType: 'RFI' | 'Inspection' | 'Photo'
  - userId: ObjectId       // Who made the change
  - action: 'create' | 'update' | 'status_change' | 'photo_add' | 'photo_remove' | 'sync' | 'reject' | 'approve' | 'flag_clock' | 'flag_late'
  - oldValue: Mixed        // Previous value (immutable)
  - newValue: Mixed        // New value (immutable)  
  - timestamp: Date        // ISO timestamp (immutable - set on creation only)
  - sessionId: String      // Optional: OpenCode session or app session
```

**Implement:**
- Append-only entries (no update/delete API)
- Restricted database permissions (only backend services can insert)
- Logging for: RFI changes, inspection decisions, photo operations, conflict resolutions, honest time flagging
- After 90 days, entries move to archived collection but remain queryable

### Example audit entry
```json
{
  "_id": "ObjectId('65a1b2c3d4e5f6a7b8c9d0e1')",
  "action": "status_change",
  "changedBy": "engineer_123",
  "changedByName": "Engineer John Smith",
  "changedAt": "2024-01-15T10:30:00Z",
  "oldValue": "Submitted",
  "newValue": "Inspected",
  "field": "status",
  "rfiId": "ObjectId('65a1b2c3d4e5f6a7b8c9d0a0')",
  "sessionId": "session_abc123"
}
```

### Overdue Calculation (Problem 6 Solution)
**Implement proper 48-hour calculation:**

```javascript
// Use server timestamps, NOT engineer's phone clock
const currentTime = new Date();
const submittedAt = new Date(rfi.submittedAt);
const inspectedAt = new Date(rfi.inspectedAt);

// Overdue if: currentTime > submittedAt + 48 hours AND NOT yet inspected
const overdue = currentTime > submittedAt + 48 * 60 * 60 * 1000 && !inspectedAt;

// Or if already inspected, check if inspection was late
const inspectionWasLate = inspectedAt > submittedAt + 48 * 60 * 60 * 1000;

// Store in RFI
rfi.isOverdue = overdue;
rfi.daysOverdue = calculateWorkingDays(submittedAt, inspectedAt || currentTime);
```

**Dashboard and backend use the same rule.**

### Docker Setup (Problem 7 Solution)
**Include React contractor portal:**

```yaml
services:
  mongodb:
    image: mongo:6
    ports: ["27017:27017"]
    volumes: - mongo_data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--eval", "db.runCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build: .
    ports: ["3000:3000"]
    depends_on: 
      mongodb:
        condition: service_healthy
    environment:
      - MONGODB_URI=mongodb://mongoadmin:example@mongodb:27017/rodic_assignment?authSource=admin
      - JWT_SECRET=your-secret-key

  web-portal:
    build: ./web-portal
    ports: ["3001:3000"]
    depends_on:
      api:
        condition: service_healthy
    environment:
      - REACT_APP_API_URL=http://localhost:3000/api/v1

  # Sample data seeder (run once)
  seed:
    image: node:20-alpine
    command: >
      sh -c "cd /workspace/backend && npm install && npm run seed"
    volumes:
      - ./backend:/workspace/backend

volumes:
  mongo_data:
```

**Also add database health checks and make the backend wait until MongoDB is ready.**

**The evaluator should be able to run:** `docker compose up --build` and access the contractor portal immediately.

**The APK will still be installed separately on the Android phone.**

### Offline Mobile Database (Problem 8 Solution)
**Complete SQLite structure:**

```
Feature	What to add
RFI submission	Explicit Submit RFI API and transition validation
Rejected RFI	Correct and resubmit workflow
Two engineers	Concurrent decision handling
Camera	React Native camera integration
GPS	Location permissions and accuracy handling
Photo resizing	Resize to 1920px max before local save
Storage warning	Actual available disk-space check
Push notification	FCM assignment notification implementation
Sample data	Automatically seed users and RFIs
Authentication	Role-based API authorization
Photo upload	Per-photo retry and acknowledgement
Resubmission	Audit history and correct status transitions

Your current API list has a separate inspection endpoint and approve/reject endpoints. Define one consistent decision workflow so the inspection isn't accidentally created twice when these endpoints are called.
```

### Backend verification status

Verified with the automated backend integration suite:
- Password-based account registration/login, Bearer-token protection, and contractor/engineer route permissions.
- Draft → Submitted → Inspected → Approved/Rejected workflow and rejection/resubmission limits.
- Compare-and-swap sync/decision updates, rejection-wins behavior, duplicate inspection handling, and photo UUID deduplication.
- Separate audit records, timestamp/overdue fields, Cloudinary configuration failure handling, and retryable photo status.
- Docker Compose configuration, MongoDB health dependency, API health endpoint, and repeatable sample-data seeding.

Not implemented or not yet verified:
- Android/iOS applications, SQLite/outbox persistence, background workers, force-stop/device-restart behavior, push notifications, and low-storage warnings.
- React web portal and its dashboard.
- Cloudinary uploads against a real account (configure credentials in the local `.env` file to exercise this external integration).
- 90-day audit archival and database-level insert-only audit permissions.
- Full assignment test coverage, including the claimed 80% threshold and device-level scenarios.
```