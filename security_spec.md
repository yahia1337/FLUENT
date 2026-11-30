# Fluentra Firestore Security Specification

## 1. Data Invariants

1. **Private Student Isolation**: Every `users/{userId}`, `progress/{progressId}`, `assignments/{assignmentId}`, and `gameSessions/{sessionId}` document belongs to a single `studentId`/`uid`. No student may read, list, update, or delete another student's profile, assignments, progress, or game scores.
2. **No Self-Assigned Teacher Role**: On `users/{userId}` creation, non-teacher callers may only create documents with `role == 'student'` and `uid == request.auth.uid`. Only verified teachers (bootstrapped admin email with `email_verified == true`, or existing `teachers/{uid}` entries) can hold `role == 'teacher'` or create `teachers/{uid}` records.
3. **Immutable Ownership & Temporal Integrity**: `uid`, `studentId`, `teacherId`, and `createdAt` cannot be modified after creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on creation and update.
4. **Terminal State Locking**: Once an `Assignment` or `ProgressRecord` reaches `status == 'completed'`, students cannot reopen or alter their score; only a verified teacher can add `teacherFeedback` or adjust state.
5. **Relational Integrity**: Creating an `Assignment` requires the referenced `studentId` in `/users/{studentId}` and `materialId` in `/materials/{materialId}` to exist. Creating a `ProgressRecord` requires `/materials/{materialId}` to exist.
6. **Zero-Trust Queries**: `allow list` rules evaluate `resource.data` directly (never `get()` or `exists()`) so students can only query documents where `studentId == request.auth.uid`.
7. **PII-Isolated Opt-In Leaderboard**: `/leaderboard/{userId}` stores only non-PII (`uid`, `displayName`, `cefrLevel`, `xp`, `streakDays`, `longestStreak`, `lessonsCompleted`, `optedIn`, `updatedAt`). Students can only list entries where `optedIn == true`, preventing any email or private data exposure.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Role Escalation**: Student creates `/users/attackerUid` with `role: "teacher"`. -> `PERMISSION_DENIED`
2. **Ghost Field Injection (Shadow Update)**: Student updates `/users/studentUid` adding `isVerifiedTeacher: true`. -> `PERMISSION_DENIED`
3. **Cross-Student Snooping (Get)**: Student A calls `getDoc(/users/studentBUid)` or `getDoc(/progress/studentB_mat1)`. -> `PERMISSION_DENIED`
4. **Cross-Student Scraping (List)**: Student A runs `getDocs(collection(db, "progress"))` without `where("studentId", "==", studentA)`. -> `PERMISSION_DENIED`
5. **Spoofed Admin Email (Unverified)**: Unverified user with spoofed email claim attempts teacher write. -> `PERMISSION_DENIED`
6. **Student Publishing Materials**: Student attempts `setDoc(/materials/fake1, ...)` to inject curriculum. -> `PERMISSION_DENIED`
7. **Student Altering Teacher Feedback**: Student updates `/progress/p1` changing `teacherFeedback: "100% Perfect"`. -> `PERMISSION_DENIED`
8. **Score Tampering After Completion**: Student updates a `completed` `/progress/p1` to raise `score` from 40 to 100. -> `PERMISSION_DENIED`
9. **Identity Spoofing on Game Session**: Student A creates `/gameSessions/g1` with `studentId: "studentB"`. -> `PERMISSION_DENIED`
10. **ID Poisoning (Denial of Wallet)**: Attacker writes document with 2KB ID string or `lessonBody` exceeding 8000 chars. -> `PERMISSION_DENIED`
11. **Timestamp Forgery**: Client creates `/progress/p1` with `createdAt` set to a forged past timestamp instead of `serverTimestamp()`. -> `PERMISSION_DENIED`
12. **Orphan Assignment Creation**: Teacher creates `/assignments/a1` referencing a non-existent `studentId` or `materialId`. -> `PERMISSION_DENIED`
