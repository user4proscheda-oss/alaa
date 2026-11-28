# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Asymmetric Household Isolation**:
   - Every user owns and writes strictly to `/users/{userId}`, `/users/{userId}/categories/{categoryId}`, and `/users/{userId}/transactions/{transactionId}` under their own name (`ownerName`).
   - **Husband accounts (`role == 'husband'`)** can NEVER set a non-empty `authorizedViewerEmail`, ensuring the wife can NEVER read, list, or view any of the husband's categories, transactions, or profile.
   - **Wife accounts (`role == 'wife'`)** may optionally authorize a specific verified husband email via `/householdLinks/{wifeUid}` and `authorizedViewerEmail`, granting that husband read-only (`get` and `list`) access to her section without giving him write access or giving her access to his data.
2. **PII Protection**: `/users/{userId}` contains `email` and `displayName`. Blanket `list` queries on `/users` are strictly forbidden (`allow list: if false`).
3. **Referential Integrity**: A `Transaction` cannot exist without a valid `categoryId` pointing to an existing `Category` document under the same `/users/{userId}/categories/{categoryId}` path (enforced via `existsAfter` / `getAfter` to support atomic batch creation).
4. **Immutable Ownership & Creation Timestamps**: `uid`, `userId`, `wifeUid`, and `createdAt` can never be changed after creation. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
5. **Bounded Payloads & Strict Schemas**: Every string has a strict `.size()` upper bound, `keywords` is capped at 15 elements, `amount` must be strictly positive (`> 0` and `<= 100000000`), `monthlyBudget` must be non-negative (`>= 0` and `<= 10000000`), and ghost/shadow fields are rejected via `keys().hasAll(...) && keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
6. **Zero `get()`/`exists()` inside `allow list`**: All `allow list` rules evaluate solely against `resource.data` (`existing()`) and `request.auth`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Reading or writing any `/users/{uid}/transactions/{txId}` with `auth == null` -> `PERMISSION_DENIED`.
2. **Wife Reading Husband's Section**: Wife attempting `get` or `list` on `/users/{husbandUid}/transactions` -> `PERMISSION_DENIED` (husband documents always have `authorizedViewerEmail == ''`).
3. **Unlinked Husband Reading Wife's Section**: Different user attempting `list` on `/users/{wifeUid}/transactions` where `authorizedViewerEmail != caller.email` -> `PERMISSION_DENIED`.
4. **PII List Scrape on /users**: Any user attempting `list` on `/users` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User A creating `/users/userA/transactions/tx1` with `userId: "userB"` -> `PERMISSION_DENIED`.
6. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a category, householdLink, or transaction -> `PERMISSION_DENIED`.
7. **Shadow / Ghost Field Injection**: Creating or updating a `UserProfile` with extra field `isAdmin: true` or `role: "admin"` -> `PERMISSION_DENIED`.
8. **Husband Attempting to Set `authorizedViewerEmail`**: Husband creating/updating `/users/{husbandUid}` with `role: 'husband'` and non-empty `authorizedViewerEmail` -> `PERMISSION_DENIED`.
9. **Husband Mutating Wife's Transactions**: Linked husband attempting `create`, `update`, or `delete` on `/users/{wifeUid}/transactions/{txId}` -> `PERMISSION_DENIED`.
10. **Orphaned Transaction (Missing Category)**: Creating a `Transaction` referencing a non-existent `categoryId: "nonexistent_cat"` -> `PERMISSION_DENIED`.
11. **Oversized String / Unbounded Keywords**: Creating a `Transaction` with 5,000-char `notes` or `Category` with 16 keywords -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Creating a `Transaction` or `HouseholdLink` with `createdAt` != `request.time` -> `PERMISSION_DENIED`.
