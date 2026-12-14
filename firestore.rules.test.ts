// Security Rules Verification Specification for ReplyPilot AI
// Maps each of the Dirty Dozen attack vectors to expected PERMISSION_DENIED outcomes.

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expectedOutcome: 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_TESTS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Unverified Email Spoofing',
    collection: 'profiles',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isVerified() requires request.auth.token.email_verified == true',
  },
  {
    id: 2,
    name: 'Cross-Tenant Profile Read',
    collection: 'profiles',
    operation: 'get',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'request.auth.uid must strictly equal {userId}',
  },
  {
    id: 3,
    name: 'Cross-Tenant List Scraping',
    collection: 'faqs',
    operation: 'list',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'allow list requires resource.data.userId == request.auth.uid',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Business',
    collection: 'businesses',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidBusiness enforces keys().hasOnly(...) to block unknown properties',
  },
  {
    id: 5,
    name: 'Orphaned FAQ Injection',
    collection: 'faqs',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'ownsBusiness() verifies parent business document exists via exists()',
  },
  {
    id: 6,
    name: 'Cross-Tenant FAQ Attachment',
    collection: 'faqs',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'ownsBusiness() verifies parent business userId == request.auth.uid',
  },
  {
    id: 7,
    name: 'ID Poisoning',
    collection: 'products',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidId() caps IDs at 128 chars matching ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 8,
    name: 'Client-Side Timestamp Forgery',
    collection: 'generations',
    operation: 'create',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'createdAt and updatedAt must strictly equal request.time',
  },
  {
    id: 9,
    name: 'Owner Reassignment Attack',
    collection: 'businesses',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'userId is immutable and excluded from affectedKeys().hasOnly(...)',
  },
  {
    id: 10,
    name: 'Subscription Self-Upgrade Attack',
    collection: 'subscriptions',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'allow update, delete: if false prevents client-side plan elevation',
  },
  {
    id: 11,
    name: 'Usage Quota Reset Attack',
    collection: 'usage_daily',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'incoming().count == existing().count + 1 prevents resetting or decrementing usage',
  },
  {
    id: 12,
    name: 'Generation Value Poisoning',
    collection: 'generations',
    operation: 'update',
    expectedOutcome: 'PERMISSION_DENIED',
    rationale: 'isValidGeneration enforces 4000-char cap and feedbackRating enum allowlist',
  },
];
