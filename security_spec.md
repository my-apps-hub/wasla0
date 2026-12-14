# Wasla Security Specification (Phase 0)

## Data Invariants
1. User profiles (`/users/{userId}`) contain PII (`email`) and may only be read, created, or updated by `request.auth.uid == userId` with verified email (`request.auth.token.email_verified == true`) and immutable `role: 'merchant'`.
2. Customers (`/customers/{customerId}`) and Orders (`/orders/{orderId}`) belong strictly to a single merchant (`ownerId == request.auth.uid`). No cross-merchant reads or list queries are allowed.
3. Order History (`/orders/{orderId}/history/{historyId}`) is append-only, must reference an existing parent `/orders/{orderId}` owned by `request.auth.uid` (enforced via `existsAfter` / `getAfter` on atomic batch creation and `get` on subsequent status updates).
4. Once an Order reaches a terminal status (`Delivered` or `Cancelled`), subsequent updates are denied to preserve audit integrity.
5. Every string field is bounded with `.size()` and every ID path variable matches `^[a-zA-Z0-9_\\-]+$`.
6. All `createdAt` and `updatedAt` timestamps must equal `request.time`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/list on `/orders`
2. Unauthenticated write on `/users/{uid}`
3. Shadow field injection (`isAdmin: true`) on `/users/{uid}` create
4. Self-assigned privilege escalation (`role: "admin"`) on `/users/{uid}`
5. Cross-user PII read (`get /users/otherUid` while signed in as `uidA`)
6. Forged `ownerId` (`ownerId: "victimUid"`) when creating `/orders/{orderId}`
7. Unverified email spoof (`email_verified: false`) writing to `/orders/{orderId}`
8. Oversized ID poisoning (200-char doc ID or invalid chars `$bad#id`)
9. Unbounded `items` array (>20 items) or empty `items` array (`[]`) on `/orders/{orderId}`
10. Modifying immutable `createdAt` or `ownerId` during `/orders/{orderId}` update
11. Updating an order whose existing `status` is already `Delivered` or `Cancelled`
12. Creating `/orders/{orderId}/history/{historyId}` without matching parent `/orders/{orderId}` ownership
