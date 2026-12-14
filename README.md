# ReplyPilot AI

Every customer message deserves a smarter reply.

ReplyPilot AI is an interactive 3D SaaS customer-communication studio built for small businesses, boutiques, Instagram sellers, electronics shops, and local service providers across India and globally.

## Features
- **Interactive 3D Spatial Workspace (Three.js)**: Real-time 3D communication core, orbital knowledge vault, camera preset damping, station raycasting, exploded core inspection, and collapsible control dock.
- **Business-Isolated Knowledge Base**: Store business details, delivery/return/refund policies, FAQs, and INR product/service catalogs per authenticated user.
- **Grounded AI Reply Engine**: Server-side Gemini (`gemini-4-hydrogen` via `@google/genai`) strictly grounded to your business data with prompt-injection protection, rate limiting, and zero hallucinated pricing or policies.
- **India-First Localization**: Native **English, Hindi, and Telugu** generation, `INR (₹)` pricing, and `Asia/Kolkata` daily usage quota tracking.
- **Conversation History & Feedback**: Search, filter by language/tone, edit, copy, rate, and manage saved replies.
- **Payment-Ready Architecture**: Free (`₹0/mo`, 10/day), Starter (`₹199/mo`, 100/day), and Pro (`₹499/mo`, 500/day) plans with HMAC-SHA256 Razorpay webhook signature verification (`/api/billing/verify-webhook`).

## Environment Variables
See `.env.example`:
- `GEMINI_API_KEY`: Server-side Gemini API key (configured via Secrets).
- `APP_URL`: Hosted application URL.
- `RAZORPAY_KEY_ID` / `RAZORPAY_WEBHOOK_SECRET` (optional): Required to enable live Razorpay subscription verification.

## Local Development
```bash
npm install
npm run dev
```

## Verification & Testing
```bash
npm run lint
npm run build
npx tsx tests/replypilot.test.ts
npx eslint firestore.rules
```
