# Security Specification & Red Team Test Matrix

## 1. Data Invariants
1. Every document in `missions`, `documents`, and `users` belongs strictly to a single authenticated user (`ownerId == request.auth.uid`).
2. All writes require `request.auth != null` and `request.auth.token.email_verified == true`.
3. `ownerId` and `createdAt` are immutable after document creation.
4. `createdAt` on create and `updatedAt` on create/update must equal server `request.time`.
5. No document ID may exceed 128 characters or contain characters outside `^[a-zA-Z0-9_\-]+$`.
6. Once a `mission` reaches terminal state `approved` or `rejected`, client updates are blocked except moving `ceoNote` is prohibited — status transitions cannot bypass approval rules.
7. `externalActionStatus` must never auto-transition to `approved_ready_manual_send` unless `status == 'approved'`.
8. All list queries on `missions` and `documents` explicitly enforce `resource.data.ownerId == request.auth.uid` inside the rules themselves (never delegated to client).
9. `users/{userId}` contains private PII (`email`); only `request.auth.uid == userId` may read or write it. No listing of `/users` is permitted.
10. Unknown/ghost fields are rejected on create via `keys().hasOnly(...)` and on update via `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Identity Spoof on Mission Create**: `ownerId: "victim-uid"` while authenticated as `"attacker-uid"` -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated with `email_verified: false` attempting `missions` create -> `PERMISSION_DENIED`.
3. **Ghost / Shadow Field Injection**: Creating a mission with extra field `isAdmin: true` or `bypassApproval: true` -> `PERMISSION_DENIED`.
4. **Invalid Document ID Poisoning**: Creating `/missions/bad id with spaces!!!` or 200-char ID -> `PERMISSION_DENIED`.
5. **Cross-User Read / Scrape**: `list /missions` without owner restriction or `get /missions/{otherUsersId}` -> `PERMISSION_DENIED`.
6. **PII Leak on `/users`**: Authenticated non-owner attempting `get /users/{victimId}` or `list /users` -> `PERMISSION_DENIED`.
7. **Owner Reassignment on Update**: Updating `ownerId` on an owned mission -> `PERMISSION_DENIED`.
8. **Fake Timestamp Injection**: Submitting `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
9. **Oversized Payload / Denial-of-Wallet**: Submitting `brief` with 10,000 characters or `findings` array with 100 items -> `PERMISSION_DENIED`.
10. **External Action Bypass**: Updating `externalActionStatus: "approved_ready_manual_send"` while `status` is still `"awaiting_approval"` -> `PERMISSION_DENIED`.
11. **Terminal State Mutation**: Modifying `status` or `executiveSummary` on a mission whose existing `status` is `"approved"` or `"rejected"` -> `PERMISSION_DENIED`.
12. **Value Poisoning on Document Update**: Updating `approvalStatus` to `"super_admin"` or setting `title` to a number -> `PERMISSION_DENIED`.
