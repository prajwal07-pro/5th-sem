# Smart College Management System — Unified Database Schema (`DATABASE_SCHEMA.md`)

All three applications (`class_companion`, `teacher-page`, `sec-bus-dash`) share a single Cloud Firestore database and Firebase Authentication project.

---

## 1. Canonical Conventions

- **Primary User Identifier**: Firebase Auth `uid` (`string`) is the canonical document ID in `users/{uid}` and `biometrics/{uid}`.
- **Institutional Identifiers**: `studentId` (e.g. `"USN123"` / `"1MS22CS001"`) and `employeeId` (e.g. `"EMP042"`) are stored as profile fields, separate from `uid`.
- **Roles**: `'student' | 'teacher' | 'guard' | 'driver'`
- **Account Status**: `'active' | 'pending_approval' | 'suspended'`
  - Students default to `'active'` upon email registration.
  - Privileged roles (`teacher`, `guard`, `driver`) default to `'pending_approval'` unless provisioned by an admin or verified via server-side Cloud Function / emulator seed.
- **Departments**: Canonical codes (`'CS'`, `'EC'`, `'ME'`, `'CE'`, `'EE'`, `'AI'`) with display labels (`'Computer Science'`, etc.) defined in `shared/constants.ts`.
- **Semester**: Normalized string `'1'` through `'8'` (legacy `6`, `"6"`, `"Sem 6"` normalized to `"6"`).
- **Timestamps**: Firestore `Timestamp` (`serverTimestamp()` on writes).

---

## 2. Collections

### `users/{uid}`
| Field | Type | Notes |
|---|---|---|
| `uid` | `string` | Matches Firebase Auth UID |
| `name` | `string` | Display name |
| `email` | `string` | Auth email |
| `role` | `'student' \| 'teacher' \| 'guard' \| 'driver'` | Immutable by user in Firestore rules |
| `studentId` | `string?` | For students |
| `employeeId` | `string?` | For teachers, guards, drivers |
| `department` | `string` | Canonical code (e.g. `'CS'`, `'Security'`, `'Transport'`) |
| `semester` | `string?` | Normalized `'1'..'8'` for students |
| `profilePhoto` | `string?` | Storage URL or data URL |
| `hasBiometric` | `boolean` | Indicates enrolled face descriptor in `biometrics/{uid}` |
| `accountStatus` | `'active' \| 'pending_approval' \| 'suspended'` | Controlled by admin/server |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `biometrics/{uid}` (Private — owner write/read only, never listed)
| Field | Type | Notes |
|---|---|---|
| `uid` | `string` | Firebase Auth UID |
| `faceDescriptor` | `number[]` | 128-dimension Euclidean vector |
| `modelVersion` | `string` | `'face-api-ssd-mobilenetv1-128'` |
| `consentGiven` | `boolean` | Explicit user consent |
| `updatedAt` | `Timestamp` | |

### `timetables/{dept}_{sem}_{day}`
Example ID: `CS_6_Monday`
| Field | Type | Notes |
|---|---|---|
| `department` | `string` | e.g. `'CS'` |
| `semester` | `string` | e.g. `'6'` |
| `section` | `string?` | Optional section |
| `day` | `string` | `'Monday'..'Saturday'` |
| `slots` | `TimetableSlot[]` | `{ slotId, subject, teacherUid, teacherName, room, startTime, endTime }` |
| `updatedBy` | `string` | Teacher UID |
| `updatedAt` | `Timestamp` | |

### `class_sessions/{date}_{slotId}`
Canonical live class status for a specific date (`YYYY-MM-DD`) and timetable `slotId`.
| Field | Type | Notes |
|---|---|---|
| `sessionId` | `string` | `{date}_{slotId}` |
| `date` | `string` | `YYYY-MM-DD` |
| `slotId` | `string` | Matches `timetables.slots[].slotId` |
| `department` | `string` | |
| `semester` | `string` | |
| `subject` | `string` | |
| `teacherUid` | `string` | |
| `teacherName` | `string` | |
| `room` | `string` | |
| `startTime` | `string` | |
| `endTime` | `string` | |
| `status` | `'ON' \| 'OFF' \| 'SUBSTITUTE'` | |
| `substituteTeacherUid` | `string?` | |
| `substituteTeacherName` | `string?` | |
| `updatedAt` | `Timestamp` | |

### `attendance/{sessionId}_{studentUid}`
Deterministic ID prevents duplicate attendance per student per session.
| Field | Type | Notes |
|---|---|---|
| `studentUid` | `string` | |
| `studentId` | `string?` | Institutional ID |
| `studentName` | `string` | |
| `teacherUid` | `string` | |
| `sessionId` | `string` | |
| `subjectId` | `string` | |
| `subjectName` | `string` | |
| `department` | `string` | |
| `semester` | `string` | |
| `date` | `string` | `YYYY-MM-DD` |
| `status` | `'present' \| 'absent'` | |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `assignments/{assignmentId}`
| Field | Type | Notes |
|---|---|---|
| `title` | `string` | |
| `description` | `string` | |
| `subject` | `string` | |
| `department` | `string` | |
| `semester` | `string` | |
| `teacherUid` | `string` | |
| `teacherName` | `string` | |
| `dueDate` | `Timestamp` | |
| `attachments` | `string[]?` | |
| `status` | `'active' \| 'archived'` | |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `submissions/{assignmentId}_{studentUid}`
Deterministic ID prevents duplicate submissions.
| Field | Type | Notes |
|---|---|---|
| `assignmentId` | `string` | |
| `studentUid` | `string` | |
| `studentName` | `string` | |
| `status` | `'submitted' \| 'completed'` | |
| `fileUrl` | `string?` | Optional Storage URL |
| `feedback` | `string?` | Optional teacher feedback |
| `submittedAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `gate_passes/{passId}`
Lifecycle: `PENDING` -> `APPROVED` | `REJECTED` -> `COMPLETED`
| Field | Type | Notes |
|---|---|---|
| `studentUid` | `string` | |
| `studentName` | `string` | |
| `studentId` | `string?` | Institutional ID |
| `department` | `string` | |
| `semester` | `string?` | |
| `reason` | `string` | |
| `outTime` | `Timestamp` | Requested exit time |
| `expectedReturn` | `Timestamp` | |
| `status` | `'PENDING' \| 'APPROVED' \| 'REJECTED' \| 'COMPLETED'` | |
| `approvedByUid` | `string?` | Teacher UID |
| `approvedByName` | `string?` | |
| `approvedAt` | `Timestamp?` | |
| `guardUid` | `string?` | Guard UID |
| `guardName` | `string?` | |
| `actualExitTime` | `Timestamp?` | |
| `actualReturnTime` | `Timestamp?` | |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `buses/{busId}`
| Field | Type | Notes |
|---|---|---|
| `busId` | `string` | |
| `busNumber` | `string` | |
| `route` | `string` | Permanent route name (never overwritten by GPS) |
| `assignedDriverUid` | `string?` | Driver authorized to operate |
| `driverName` | `string?` | |
| `activeTripId` | `string?` | |
| `currentLocation` | `{ lat: number; lng: number } \| null` | |
| `speed` | `number?` | m/s or km/h |
| `status` | `'MOVING' \| 'STOPPED'` | |
| `eta` | `string?` | Only when genuinely computed |
| `lastLocationUpdate` | `Timestamp?` | |

### `career_hub/{eventId}`
| Field | Type | Notes |
|---|---|---|
| `title` | `string` | |
| `type` | `'hackathon' \| 'workshop' \| 'techfest' \| 'placement' \| 'mentorship'` | |
| `content` | `string` | Description |
| `date` | `Timestamp?` | Event date |
| `venue` | `string?` | |
| `eligibility` | `string?` | |
| `links` | `string[]` | Validated URLs |
| `imageUrl` | `string?` | |
| `postedByUid` | `string` | Teacher UID |
| `postedByName` | `string` | |
| `createdAt` | `Timestamp` | |

### `announcements/{announcementId}`
| Field | Type | Notes |
|---|---|---|
| `title` | `string` | |
| `content` | `string` | |
| `priority` | `'normal' \| 'high' \| 'urgent'` | |
| `targetAudience` | `string` | `'All'`, department code, or `'Faculty'` |
| `authorUid` | `string` | |
| `authorName` | `string` | |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `complaints/{complaintId}`
| Field | Type | Notes |
|---|---|---|
| `studentUid` | `string?` | Omitted or null on public/teacher read when `isAnonymous === true`; stored in `complaint_private/{complaintId}` if needed for audit |
| `studentName` | `string?` | Only when `!isAnonymous` |
| `department` | `string?` | |
| `semester` | `string?` | |
| `category` | `'infrastructure' \| 'academic' \| 'ragging' \| 'other'` | |
| `title` | `string` | |
| `description` | `string` | |
| `isAnonymous` | `boolean` | |
| `status` | `'submitted' \| 'in-review' \| 'resolved'` | |
| `resolvedByUid` | `string?` | |
| `resolvedByName` | `string?` | |
| `resolutionNote` | `string?` | |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### `users/{uid}/focus_sessions/{sessionId}` & `users/{uid}/quiz_results/{resultId}`
Scoped strictly under the authenticated student's `uid` so students can read/write only their own learning records.
