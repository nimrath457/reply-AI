import React, { useState } from 'react';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { AppRoute } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { SpatialCard } from './SpatialCard.tsx';
import { ReplyPilot3DScene } from './three/ReplyPilot3DScene.tsx';

interface AuthViewProps {
  mode: 'login' | 'signup';
  onNavigate: (route: AppRoute) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ mode, onNavigate }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      onNavigate('/dashboard');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in right now.';
      if (!msg.includes('popup-closed-by-user')) {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050a18] text-white flex flex-col justify-between overflow-hidden">
      <div className="fixed inset-0 z-0">
        <ReplyPilot3DScene
          preset="overview"
          explodedAmount={0.14}
          lightingMood="studio"
          interactive={true}
          telemetry={{
            faqCount: 4,
            productCount: 4,
            generationCount: 8,
            dailyUsed: 2,
            dailyLimit: 10,
            activeLanguage: 'English',
            isGenerating: loading,
          }}
        />
      </div>

      <header className="relative z-10 px-6 py-5 flex items-center justify-between max-w-7xl w-full mx-auto pointer-events-none">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="pointer-events-auto inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>
        <div className="pointer-events-auto">
          <BrandLogo variant="light" />
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-10 pointer-events-none">
        <div className="w-full max-w-md pointer-events-auto">
          <SpatialCard intensity={7} className="p-8">
            <p className="text-xs font-medium text-blue-400 mb-2">
              {mode === 'signup' ? 'Create Business Workspace' : 'Workspace Sign In'}
            </p>
            <h1 className="font-display text-2xl font-bold text-white mb-2">
              {mode === 'signup'
                ? 'Launch your ReplyPilot AI studio'
                : 'Welcome back to ReplyPilot AI'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              Sign in with your verified Google account to manage your isolated business knowledge base, FAQs, and cursor-reactive 3D reply command studio.
            </p>

            {error && (
              <div className="mb-5 rounded-xl bg-rose-950/75 border border-rose-800/80 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-900 font-semibold text-sm transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
                  <span>Connecting session...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="mt-6 pt-5 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <span>Tenant-isolated Firestore rules</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate(mode === 'signup' ? '/login' : '/signup')}
                className="text-blue-400 hover:text-blue-300 font-medium cursor-pointer"
              >
                {mode === 'signup' ? 'Have an account? Sign In' : 'New here? Start Free'}
              </button>
            </div>
          </SpatialCard>
        </div>
      </main>

      <footer className="relative z-10 px-6 py-4 text-center text-xs text-slate-500 pointer-events-none">
        ReplyPilot AI · Secured by Firebase Authentication
      </footer>
    </div>
  );
};
