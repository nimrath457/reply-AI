import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json';
import {
  NIMRATH_DEMO_CONTEXT,
  generateGroundedReply,
  sanitizeField,
  validateGenerateRequest,
} from './src/server/aiEngine.ts';
import type { LanguageOption, ResponseLengthOption, ToneOption } from './src/types.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
}

// Sliding-window in-memory rate limiter per key
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key) ?? [];
  const valid = existing.filter((ts) => now - ts < windowMs);
  if (valid.length >= maxRequests) {
    rateBuckets.set(key, valid);
    return false;
  }
  valid.push(now);
  rateBuckets.set(key, valid);
  return true;
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication token is empty.' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Verified email required for AI generation.' });
      return;
    }
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Raw body capture for webhook signature verification before JSON parsing
  app.post(
    '/api/billing/verify-webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    (req: Request, res: Response) => {
      const secret = process.env['RAZORPAY_WEBHOOK_SECRET'];
      if (!secret) {
        res.status(501).json({
          error: 'Razorpay webhook verification is not configured on this environment.',
          configured: false,
        });
        return;
      }

      const signature = req.header('x-razorpay-signature') ?? '';
      if (!signature || !Buffer.isBuffer(req.body)) {
        res.status(400).json({ error: 'Missing signature or raw webhook payload.' });
        return;
      }

      const expected = crypto.createHmac('sha256', secret).update(req.body).digest('hex');
      const sigBuf = Buffer.from(signature, 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');

      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(401).json({ error: 'Invalid webhook signature.' });
        return;
      }

      res.json({ verified: true, receivedAt: new Date().toISOString() });
    },
  );

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'replypilot-ai',
      timezone: 'Asia/Kolkata',
      aiConfigured: Boolean(process.env['GEMINI_API_KEY'] && process.env['GEMINI_API_KEY'] !== 'MY_GEMINI_API_KEY'),
      razorpayConfigured: Boolean(process.env['RAZORPAY_WEBHOOK_SECRET']),
    });
  });

  // Public rate-limited landing-page interactive demo grounded strictly to Nimrath Fashion sample
  app.post('/api/ai/demo', async (req: Request, res: Response) => {
    const ipKey = `demo:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 6, 60_000)) {
      res.status(429).json({ error: 'Demo rate limit reached. Please wait a minute or sign in.' });
      return;
    }

    try {
      const customerMessage = sanitizeField(req.body?.customerMessage, 600);
      if (!customerMessage) {
        res.status(400).json({ error: 'Please enter a customer message to preview.' });
        return;
      }
      const language = (['English', 'Hindi', 'Telugu'].includes(req.body?.language)
        ? req.body.language
        : 'English') as LanguageOption;
      const tone = (['Friendly', 'Professional', 'Casual', 'Polite', 'Persuasive'].includes(req.body?.tone)
        ? req.body.tone
        : 'Friendly') as ToneOption;
      const responseLength: ResponseLengthOption = 'Short';

      const result = await generateGroundedReply({
        customerMessage,
        language,
        tone,
        responseLength,
        businessContext: NIMRATH_DEMO_CONTEXT,
      });

      res.json(result);
    } catch (error: unknown) {
      console.error('Demo generation error:', error);
      const message =
        error instanceof Error ? error.message : 'Unable to generate demo reply right now.';
      res.status(502).json({ error: message });
    }
  });

  // Authenticated SaaS AI generation route
  app.post(
    '/api/ai/generate',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const uid = req.user!.uid;
      if (!checkRateLimit(`user:${uid}`, 15, 60_000)) {
        res.status(429).json({
          error: 'Rate limit exceeded (max 15 generations per minute). Please pause briefly.',
        });
        return;
      }

      try {
        const validated = validateGenerateRequest(req.body);
        const result = await generateGroundedReply(validated);
        res.json(result);
      } catch (error: unknown) {
        console.error('AI generation error:', error);
        const message =
          error instanceof Error ? error.message : 'Failed to generate reply.';
        const status =
          message.includes('required') ||
          message.includes('Invalid') ||
          message.includes('Unsupported')
            ? 400
            : 502;
        res.status(status).json({ error: message });
      }
    },
  );

  const isProd = process.env['NODE_ENV'] === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env['PORT'] || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`ReplyPilot AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
