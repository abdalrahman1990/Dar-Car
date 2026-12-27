# Security Specification — Luster Car Wash & Wash Card

## Data Invariants

1. Every `/users/{userId}` document is strictly scoped to its owner (`request.auth.uid == userId`), requires `email_verified == true`, and cannot be listed by any client.
2. Every `/vehicles/{vehicleId}` document must belong to a verified authenticated `ownerId` matching `request.auth.uid`, with immutable `ownerId` and `createdAt`, validated body type, size, hex paint color, and license plate format.
3. Every `/bookings/{bookingId}` document must reference a valid existing (or atomically batch-created) `/vehicles/{vehicleId}` owned by the same `request.auth.uid`.
4. Bookings enforce terminal state locking: once `status` becomes `completed` or `cancelled`, no further updates are permitted.
5. Every `/cardTransactions/{txId}` entry is append-only (`update` and `delete` denied) and scoped strictly to `ownerId == request.auth.uid`.
6. All `create` and `update` operations validate `createdAt` / `updatedAt` strictly against `request.time`.

## The Dirty Dozen Adversarial Payloads

1. **Identity Spoof on Vehicle Create**: Creating `/vehicles/veh_1` with `ownerId: "victim_uid"` as `attacker_uid` → `PERMISSION_DENIED`.
2. **Shadow Field Injection**: Creating `/vehicles/veh_2` with extra field `isAdmin: true` → `PERMISSION_DENIED` (`hasOnly` rejection).
3. **Oversized ID Poisoning**: Creating `/vehicles/<200-char-id>` → `PERMISSION_DENIED` (`isValidId` rejection).
4. **Invalid Hex Color**: Creating `/vehicles/veh_3` with `colorHex: "javascript:alert(1)"` → `PERMISSION_DENIED` (regex rejection).
5. **Unverified Email Write**: Creating `/users/u1` with `token.email_verified: false` → `PERMISSION_DENIED`.
6. **Cross-User Profile Read**: Reading `/users/victim_uid` as `attacker_uid` → `PERMISSION_DENIED`.
7. **Blanket Users List**: Listing `/users` collection → `PERMISSION_DENIED`.
8. **Orphaned Booking**: Creating `/bookings/b1` referencing non-existent or another user's `vehicleId` → `PERMISSION_DENIED` (`existsAfter` / `getAfter` rejection).
9. **Terminal State Reopen**: Updating `/bookings/b_done` from `status: "completed"` back to `status: "confirmed"` → `PERMISSION_DENIED`.
10. **Value Poisoning on Update**: Updating `/bookings/b1` with `notes: <1000 chars>` → `PERMISSION_DENIED` (`isValidBooking` rejection).
11. **Ledger Tampering**: Updating or deleting `/cardTransactions/tx_1` → `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating `/vehicles/veh_4` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` → `PERMISSION_DENIED`.
