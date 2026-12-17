# Security Specification — VaqtReja Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}/...` belongs strictly to `userId == request.auth.uid`, with verified email (`request.auth.token.email_verified == true`) for all writes.
2. Document IDs (`userId`, `taskId`, `slotId`, `settingId`, `docId`) match `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
3. `Task` documents must satisfy strict key allowlists (`hasAll`, `hasOnly`), bounded string sizes, integer duration (`5 <= durationMinutes <= 480`), enum `priority` (`low | medium | high | critical`), enum `status` (`pending | in_progress | completed`), immutable `ownerId` and `createdAt`, and server timestamp integrity (`request.time`).
4. Terminal state lock: once a task's `status == 'completed'`, subsequent updates are rejected.
5. `BusySlot` documents validate date (`YYYY-MM-DD`) and time (`HH:MM`) formats, immutable `ownerId` and `createdAt`.
6. PII (`email`, `displayName`) is isolated in `/users/{userId}/private/{docId}`, readable/writable only by the owner.
7. List queries explicitly enforce `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/u1/tasks/t1`.
2. Cross-user read/write by `u2` on `/users/u1/tasks/t1`.
3. Unverified email write (`email_verified: false`).
4. Identity spoofing (`ownerId: 'other_user'` inside `/users/u1/tasks/t1`).
5. Shadow field injection (`isAdmin: true` or `extraField: 'x'` on create or update).
6. Resource poisoning (1KB+ `title` or oversized `taskId` with invalid chars `../hack`).
7. Invalid duration (`durationMinutes: 99999` or `-10` or `"60"`).
8. Invalid priority (`priority: "super_urgent"`).
9. Terminal state mutation (updating a task whose `existing().status == 'completed'`).
10. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
11. Mutating immutable `ownerId` or `createdAt` on update.
12. Cross-user PII read on `/users/u1/private/info` by `u2`.
