# Security Specification — Papeles al Día (Códigos de Activación y Panel Admin)

## Data Invariants
1. **Local-Only Vehicle Privacy**: Vehicle records, license plates, documents, QR payloads, driver's license, and photos remain strictly in browser IndexedDB (`papeles_al_dia_db`). Zero vehicle data is stored in Firestore.
2. **PII Isolation (Split Collection)**: `/activation_codes/{codeId}` contains zero PII (no buyer names, emails, phone numbers, or sale notes). All buyer PII lives exclusively in `/client_records/{codeId}`, which is strictly restricted to verified admins.
3. **Code Format & Entropy**: Every code ID matches `^PAD-[A-Z0-9]{4}-[A-Z0-9]{4}$` (13 chars).
4. **No Public Listing**: Only a verified admin can `list` `/activation_codes` or `/client_records`.
5. **Single-Use Terminal Transition**: Public clients may only update `/activation_codes/{codeId}` when `existing().status == 'available'` -> `incoming().status == 'redeemed'`, changing only `['status', 'deviceLabel', 'updatedAt', 'redeemedAt']` with server timestamps (`request.time`). Once `'redeemed'` or `'revoked'`, non-admins cannot mutate the code again.
6. **Atomic Creation**: Creating a `/client_records/{codeId}` document requires `existsAfter(/databases/$(database)/documents/activation_codes/$(codeId))` so orphaned client records cannot exist without a paired activation code.
7. **Admin Bootstrapping & Spoof Protection**: Admin access requires `request.auth != null` AND either `(request.auth.token.email == 'cgonzalez.byd@gmail.com' && request.auth.token.email_verified == true)` OR existence of `/admins/$(request.auth.uid)`. Client SDKs cannot write to `/admins/{uid}`.

## Dirty Dozen Adversarial Payloads
1. **Shadow Field Injection on Redemption**: Update `/activation_codes/PAD-AAAA-1111` with `{ status: 'redeemed', deviceLabel: 'iPhone', updatedAt: serverTime, redeemedAt: serverTime, isAdmin: true }` -> `PERMISSION_DENIED`.
2. **Unverified Admin Email Spoof**: Auth token `{ email: 'cgonzalez.byd@gmail.com', email_verified: false }` reading `/client_records` -> `PERMISSION_DENIED`.
3. **Anonymous List Scraping of Codes**: Unauthenticated `list` on `/activation_codes` -> `PERMISSION_DENIED`.
4. **Anonymous PII Read**: Unauthenticated `get` on `/client_records/PAD-AAAA-1111` -> `PERMISSION_DENIED`.
5. **Re-activating a Revoked Code**: Public client attempts to change `status: 'revoked'` -> `'redeemed'` -> `PERMISSION_DENIED`.
6. **Double Redemption / Overwrite**: Public client attempts to overwrite `deviceLabel` on an already `'redeemed'` code -> `PERMISSION_DENIED`.
7. **Malformed ID Poisoning**: Client attempts `get` on `/activation_codes/` with a 500-char string -> `PERMISSION_DENIED`.
8. **Forged Timestamp on Redemption**: Client submits client-picked `redeemedAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
9. **Value Poisoning on Device Label**: Public client sends 500-char `deviceLabel` -> `PERMISSION_DENIED`.
10. **OwnerId Spoofing on Create**: Signed-in non-admin or spoofed `ownerId` creating `/activation_codes/{codeId}` -> `PERMISSION_DENIED`.
11. **Self-Assigned Admin Privilege**: Signed-in user writes `/admins/{uid}` with `{ role: 'admin' }` -> `PERMISSION_DENIED`.
12. **Orphaned Client Record**: Admin creates `/client_records/PAD-ZZZZ-9999` without batch-creating `/activation_codes/PAD-ZZZZ-9999` -> `PERMISSION_DENIED`.
