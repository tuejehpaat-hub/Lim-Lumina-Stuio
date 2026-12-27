# Lumina Kolase — Firestore Security Specification

## 1. Data Invariants
1. **Authenticated & Verified Writes**: Every write to `/albums/{albumId}` and `/users/{userId}/private/{docId}` requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Centralized Shared Catalog (`isShared == true`)**: All authenticated users may read/list albums where `resource.data.isShared == true`. Private albums (`isShared == false`) may only be read by `ownerId == request.auth.uid` or a verified admin.
3. **Strict Ownership & Admin Override**: An album's `ownerId` must equal `request.auth.uid` on create and remain immutable on update. Only the album owner (`ownerId == request.auth.uid`) or a verified admin (`admins/{uid}` exists or verified email `tuejehpaat@gmail.com`) may update or delete an album.
4. **No Shadow Fields / Strict Bounds**: Documents reject unexpected keys (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` on update), enforce `.size()` limits on every string and array (`pageTitles.size() <= 22`, `pageCaptions.size() <= 22`, `photoCount` in `0..60`), and validate document IDs with `^[a-zA-Z0-9_\-]+$`.
5. **PII Isolation**: User email addresses are NEVER stored inside `/albums/{albumId}`. Email resides strictly in `/users/{userId}/private/profile`, readable only by `userId == request.auth.uid` or a verified admin.
6. **Temporal Integrity**: `createdAt == request.time` on create (immutable on update); `updatedAt == request.time` on create and update.
7. **Admin Lockout Prevention**: `/admins/{adminId}` forbids all client-side writes (`allow write: if false`).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read/write**: Calling `create`/`list` on `/albums` with `auth == null`.
2. **Unverified email write**: Creating an album with `email_verified: false`.
3. **Identity spoofing (create)**: Setting `ownerId: "victim-uid"` when signed in as `"attacker-uid"`.
4. **Owner reassignment (update)**: Changing `ownerId` or `createdAt` on an existing album.
5. **Shadow field injection (create)**: Adding `{ isAdmin: true }` or `{ extraGhost: 1 }` to `/albums/{id}`.
6. **Shadow field injection (update)**: Updating an album with `{ role: "admin" }`.
7. **Cross-user unauthorized update/delete**: User B updating or deleting User A's album.
8. **ID poisoning**: Creating `/albums/bad id with spaces!@#` or a 200-character document ID.
9. **Value poisoning (`photoCount` / enum)**: Setting `photoCount: 999` or `orientation: "diagonal"` or `category: "Invalid"`.
10. **Unbounded array / DoW**: Submitting `pageTitles` with 25 entries (`> 22`) or a 5000-character `title`.
11. **Timestamp spoofing**: Submitting a client `Date` for `createdAt` or `updatedAt` instead of `request.time`.
12. **PII leak / Admin spoofing**: Non-owner reading `/users/victim/private/profile`, unverified email claiming `tuejehpaat@gmail.com`, or writing to `/admins/{attackerUid}`.
