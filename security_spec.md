# ReplyPilot AI — Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Owner Isolation**: Every user-owned document (`profiles`, `businesses`, `faqs`, `products`, `generations`, `subscriptions`, `usage_daily`) is strictly scoped to `request.auth.uid` with `request.auth.token.email_verified == true`.
2. **Master Gate Relational Integrity**: Every `faq` and `product` document must reference an existing `businessId` in `/businesses/{businessId}` whose `userId` equals `request.auth.uid`.
3. **Immutable Audit Fields**: `userId` / `uid`, `id`, and `createdAt` can never be reassigned after creation.
4. **Temporal Integrity**: `createdAt` (on create) and `updatedAt` (on create/update) must strictly equal `request.time`.
5. **Quota & Plan Tamper Resistance**: Clients can only initialize `subscriptions/{uid}` on the `FREE` tier (`dailyLimit == 10`) and cannot elevate `planName` or `dailyLimit` via Firestore client writes. `usage_daily` counters can only increment by `+1` per generation and never reset or decrement.
6. **Zero Shadow Fields**: Every create checks `keys().hasAll(...) && keys().hasOnly(...)`, and every update enforces `affectedKeys().hasOnly(...)` per action branch.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unverified Email Spoofing**: Authenticated user with `email_verified: false` attempts to create `/profiles/{uid}`.
2. **Cross-Tenant Profile Read**: User B attempts `get` on `/profiles/{userA_uid}` (PII leak test).
3. **Cross-Tenant List Scraping**: User B attempts `list` on `/faqs` without `where('userId', '==', uid)` or filtering by User A's UID.
4. **Shadow Field Injection on Business**: User A attempts to create `/businesses/{id}` with extra field `isVerified: true`.
5. **Orphaned FAQ Injection**: User A creates `/faqs/{faqId}` referencing `businessId: "non_existent_business"`.
6. **Cross-Tenant FAQ Attachment**: User B creates `/faqs/{faqId}` with `userId: userB` and `businessId: userA_businessId`.
7. **ID Poisoning**: User A writes `/products/{1500_char_junk_id}` exceeding 128 chars or containing invalid symbols.
8. **Client-Side Timestamp Forgery**: User A creates `/generations/{id}` with `createdAt` set to a past timestamp instead of `request.time`.
9. **Owner Reassignment Attack**: User A updates `/businesses/{id}` attempting to change `userId` to User B.
10. **Subscription Self-Upgrade Attack**: User A updates `/subscriptions/{uid}` to `{ planName: "PRO", dailyLimit: 500 }`.
11. **Usage Quota Reset Attack**: User A updates `/usage_daily/{uid}_{date}` attempting to set `count: 0` from `count: 10`.
12. **Generation Prompt/Reply Value Poisoning**: User A updates `/generations/{id}` with `generatedReply` exceeding 4,000 characters or invalid `feedbackRating: "hacked"`.
