import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Globe,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { generateDemoReply } from '../lib/apiClient.ts';
import type { AppRoute, CameraPreset, LanguageOption, ToneOption } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { SpatialCard } from './SpatialCard.tsx';
import { ReplyPilot3DScene } from './three/ReplyPilot3DScene.tsx';
import { StudioControlDock } from './three/StudioControlDock.tsx';

interface LandingPageProps {
  isAuthenticated: boolean;
  onNavigate: (route: AppRoute) => void;
}

const DEMO_PROMPTS = [
  'Do you deliver to Hyderabad?',
  'What is the price of the Chanderi Silk Anarkali Set?',
  'Can I return a custom-stitched outfit after delivery?',
];

const FAQ_ITEMS = [
  {
    q: 'How does ReplyPilot AI avoid inventing prices or policies?',
    a: 'Every reply is generated exclusively from your saved business profile, delivery/return/refund policies, FAQs, and product catalog. If a customer asks for details not in your knowledge base, ReplyPilot politely asks for confirmation instead of guessing.',
  },
  {
    q: 'Which Indian languages and messaging tones are supported?',
    a: 'ReplyPilot AI natively generates replies in English, Hindi, and Telugu across five calibrated tones: Friendly, Professional, Casual, Polite, and Persuasive.',
  },
  {
    q: 'Is my business catalog isolated from other businesses?',
    a: 'Yes. Each business workspace is strictly isolated per authenticated owner account with verified database access rules, so your pricing, policies, and customer inquiries never leak across accounts.',
  },
  {
    q: 'How do daily usage limits and INR billing work?',
    a: 'Daily quotas reset at midnight Asia/Kolkata time. You can start free with 10 replies per day, and Razorpay UPI/card subscription architecture is prepared for Starter (₹199/mo) and Pro (₹499/mo) rollouts.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isAuthenticated,
  onNavigate,
}) => {
  const [customerMessage, setCustomerMessage] = useState('Do you deliver to Hyderabad?');
  const [language, setLanguage] = useState<LanguageOption>('English');
  const [tone, setTone] = useState<ToneOption>('Friendly');
  const [demoReply, setDemoReply] = useState(
    'Yes! We deliver across Hyderabad with same-day and next-day local courier slots. Let us know your area so we can confirm the delivery timing for you.',
  );
  const [demoModel, setDemoModel] = useState('gemini-4-hydrogen');
  const [isGenerating, setIsGenerating] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [copiedDemo, setCopiedDemo] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [explodedAmount, setExplodedAmount] = useState(0.08);
  const [lightingMood, setLightingMood] = useState<'studio' | 'midnight'>('studio');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(1, Math.max(0, window.scrollY / maxScroll)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  const handleTryDemo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!customerMessage.trim()) return;
    setIsGenerating(true);
    setDemoError(null);
    setCameraPreset('generate');
    try {
      const res = await generateDemoReply({
        customerMessage: customerMessage.trim(),
        language,
        tone,
      });
      setDemoReply(res.reply);
      setDemoModel(res.model);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to generate preview right now.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyDemo = async () => {
    try {
      await navigator.clipboard.writeText(demoReply);
      setCopiedDemo(true);
      window.setTimeout(() => setCopiedDemo(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="relative min-h-screen bg-[#050a18] text-white overflow-x-hidden">
      {/* Persistent Full-App Cursor-Reactive 3D Spatial World */}
      <div className="fixed inset-0 z-0">
        <ReplyPilot3DScene
          preset={cameraPreset}
          explodedAmount={explodedAmount}
          lightingMood={lightingMood}
          interactive={true}
          scrollProgress={scrollProgress}
          onSelectStation={(st) => setCameraPreset(st)}
          telemetry={{
            faqCount: 6,
            productCount: 8,
            generationCount: 14,
            dailyUsed: 3,
            dailyLimit: 10,
            activeLanguage: language,
            isGenerating,
          }}
        />
      </div>

      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-40 bg-[#070d1a]/88 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-500 rounded-lg"
          >
            <BrandLogo variant="light" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#capabilities" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#workflow" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Pricing
            </a>
            <a href="#faqs" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/login')}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAuthenticated ? 'Open 3D Studio' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      {/* Spatial Foreground Sections (pointer-events-none outer layers so cursor & drag reach 3D space) */}
      {!cinemaMode && (
        <main className="relative z-10 pointer-events-none pb-28">
          {/* Hero Section */}
          <section id="top" className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-6 pointer-events-auto flex flex-col">
                <SpatialCard intensity={5} className="p-7 lg:p-9 h-full flex flex-col justify-center">
                  <p className="text-xs font-medium text-blue-300 tracking-wide mb-3">
                    Built for Indian boutiques, Instagram sellers &amp; local retail
                  </p>
                  <h1
                    className="font-display font-bold tracking-tight text-white leading-[1.08] mb-5"
                    style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
                  >
                    Turn Customer Messages Into Professional Replies in Seconds.
                  </h1>
                  <p className="text-base text-slate-300 leading-relaxed max-w-xl mb-7">
                    Every customer message deserves a smarter reply. Grounded strictly in your store policies, verified product prices, and FAQs—floating inside an interactive cursor-reactive 3D studio.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 mb-7">
                    <button
                      type="button"
                      onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/signup')}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{isAuthenticated ? 'Go to 3D Workspace' : 'Start Free Today'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <a
                      href="#pricing"
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm transition-colors whitespace-nowrap shrink-0"
                    >
                      View INR Plans
                    </a>
                  </div>

                  <div className="pt-5 border-t border-slate-800/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
                    <span>English · Hindi · Telugu</span>
                    <span aria-hidden="true">/</span>
                    <span>Cursor-Reactive 3D Engine</span>
                    <span aria-hidden="true">/</span>
                    <span>10 Free Replies Daily</span>
                  </div>
                </SpatialCard>
              </div>

              <div className="lg:col-span-6 pointer-events-auto flex flex-col">
                <SpatialCard intensity={5} className="p-6 lg:p-7 h-full flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-800/80">
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        Live Reply Preview · Nimrath Fashion (Hyderabad)
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Move your cursor to steer the 3D scene or test a customer inquiry below
                      </p>
                    </div>
                    <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-lg border border-slate-800 shrink-0">
                      {(['overview', 'generate', 'knowledge'] as CameraPreset[]).map((cam) => (
                        <button
                          key={cam}
                          type="button"
                          onClick={() => setCameraPreset(cam)}
                          className={`px-2 py-1 rounded text-[11px] font-medium transition-colors capitalize cursor-pointer ${
                            cameraPreset === cam
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {cam === 'generate' ? 'Core' : cam}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleTryDemo} className="space-y-4">
                    <div>
                      <label
                        htmlFor="hero-customer-msg"
                        className="block text-xs font-medium text-slate-300 mb-1.5"
                      >
                        Incoming Customer Message
                      </label>
                      <textarea
                        id="hero-customer-msg"
                        rows={2}
                        value={customerMessage}
                        onChange={(e) => setCustomerMessage(e.target.value)}
                        placeholder="Ask about delivery, product price, or returns..."
                        className="w-full rounded-xl bg-[#050a16]/95 border border-slate-700/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {DEMO_PROMPTS.map((sample) => (
                          <button
                            key={sample}
                            type="button"
                            onClick={() => setCustomerMessage(sample)}
                            className="text-xs px-2.5 py-1 rounded-md bg-slate-900/90 hover:bg-slate-800 text-slate-300 border border-slate-700/80 transition-colors cursor-pointer"
                          >
                            {sample}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Language
                        </label>
                        <div className="flex items-center gap-1 p-1 bg-[#050a16]/95 rounded-lg border border-slate-800">
                          {(['English', 'Hindi', 'Telugu'] as LanguageOption[]).map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => setLanguage(lang)}
                              className={`flex-1 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                language === lang
                                  ? 'bg-blue-600 text-white'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {lang}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="hero-tone"
                          className="block text-xs font-medium text-slate-300 mb-1"
                        >
                          Reply Tone
                        </label>
                        <select
                          id="hero-tone"
                          value={tone}
                          onChange={(e) => setTone(e.target.value as ToneOption)}
                          className="w-full h-[38px] rounded-lg bg-[#050a16]/95 border border-slate-700/80 px-3 text-xs font-medium text-white focus:outline-none focus:border-blue-500"
                        >
                          <option value="Friendly">Friendly</option>
                          <option value="Professional">Professional</option>
                          <option value="Polite">Polite</option>
                          <option value="Casual">Casual</option>
                          <option value="Persuasive">Persuasive</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isGenerating}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Generating Grounded Reply...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Generate Live Reply</span>
                        </>
                      )}
                    </button>
                  </form>

                  {demoError && (
                    <p className="mt-3 text-xs text-rose-300 bg-rose-950/70 border border-rose-800/70 rounded-lg px-3 py-2">
                      {demoError}
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-slate-800/80">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-slate-400">
                        Generated Reply · {demoModel}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyDemo}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 cursor-pointer"
                      >
                        {copiedDemo ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="rounded-xl bg-[#050a16]/95 border border-slate-800 p-4 text-sm text-slate-100 leading-relaxed min-h-[76px]">
                      {demoReply}
                    </div>
                  </div>
                </SpatialCard>
              </div>
            </div>
          </section>

          {/* Capabilities Asymmetric 3D Spatial Grid */}
          <section id="capabilities" className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <SpatialCard intensity={3} className="p-7 mb-8 max-w-2xl pointer-events-auto">
              <p className="text-xs font-semibold text-blue-400 mb-2">Core Architecture</p>
              <h2
                className="font-display text-3xl font-bold tracking-tight text-white mb-3"
                style={{ textWrap: 'balance' }}
              >
                A knowledge-first reply engine built for daily commerce
              </h2>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                Generic chatbots guess prices and fabricate store policies. ReplyPilot AI isolates your business facts inside a 3D command vault and answers strictly within your verified rules.
              </p>
            </SpatialCard>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2 pointer-events-auto">
                <SpatialCard intensity={6} className="p-8 h-full flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center mb-5">
                      <Store className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-semibold text-white mb-2">
                      01. Isolated Business Knowledge Vault
                    </h3>
                    <p className="text-slate-300 text-sm leading-relaxed max-w-xl">
                      Store your delivery coverage, 7-day return terms, refund timelines, verified INR product pricing, stock status, and frequently asked questions in a tenant-isolated workspace. Every reply cites only what you entered.
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-400">
                    <span>FAQs &amp; Answers</span>
                    <span aria-hidden="true">·</span>
                    <span>INR Product Catalog</span>
                    <span aria-hidden="true">·</span>
                    <span>Delivery &amp; Return Policies</span>
                  </div>
                </SpatialCard>
              </div>

              <div className="pointer-events-auto">
                <SpatialCard intensity={7} className="p-8 h-full">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-5">
                    <Globe className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white mb-2">
                    02. English, Hindi &amp; Telugu
                  </h3>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    Respond naturally in the customer&apos;s preferred language with five calibrated tones—from warm boutique friendliness to formal B2B clarity.
                  </p>
                </SpatialCard>
              </div>

              <div className="pointer-events-auto">
                <SpatialCard intensity={7} className="p-8 h-full">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-300 flex items-center justify-center mb-5">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-semibold text-white mb-2">
                    03. Strict Policy Guardrails
                  </h3>
                  <p className="text-slate-300 text-sm leading-relaxed">
                    Prompt-injection defense and hard system constraints ensure the assistant never invents discounts, dates, or payment confirmations.
                  </p>
                </SpatialCard>
              </div>

              <div className="md:col-span-2 pointer-events-auto">
                <SpatialCard intensity={6} className="p-8 h-full flex flex-col justify-between">
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center mb-5">
                      <Layers className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-xl font-semibold text-white mb-2">
                      04. Interactive Cursor-Driven 3D Command Center
                    </h3>
                    <p className="text-slate-300 text-sm leading-relaxed max-w-xl">
                      Navigate your business profile, knowledge vault, AI reply core, saved history, and daily quota telemetry inside a continuous Three.js 3D studio that tilts, orbits, and reacts to your cursor movement.
                    </p>
                  </div>
                  <div className="mt-6 pt-5 border-t border-slate-800/80 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400">
                    <span>Cursor Parallax &amp; Reticle Tracking</span>
                    <span aria-hidden="true">·</span>
                    <span>Exploded Core Inspection</span>
                    <span aria-hidden="true">·</span>
                    <span>Station Raycasting</span>
                  </div>
                </SpatialCard>
              </div>
            </div>
          </section>

          {/* How It Works + Attributable Customer Proof */}
          <section id="workflow" className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-6 space-y-4 pointer-events-auto">
                <SpatialCard intensity={4} className="p-6">
                  <p className="text-xs font-semibold text-blue-400 mb-2">How It Works</p>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                    From setup to customer-ready replies in three steps
                  </h2>
                </SpatialCard>

                <SpatialCard intensity={6} className="p-5">
                  <h3 className="font-display text-base font-semibold text-white mb-1">
                    01. Configure Your Store Identity
                  </h3>
                  <p className="text-sm text-slate-300">
                    Enter your business location, contact channel, delivery rules, and return/refund policies once.
                  </p>
                </SpatialCard>

                <SpatialCard intensity={6} className="p-5">
                  <h3 className="font-display text-base font-semibold text-white mb-1">
                    02. Add Products &amp; Frequent Questions
                  </h3>
                  <p className="text-sm text-slate-300">
                    Populate your catalog with exact INR prices, stock status, and answers to repetitive customer DMs.
                  </p>
                </SpatialCard>

                <SpatialCard intensity={6} className="p-5">
                  <h3 className="font-display text-base font-semibold text-white mb-1">
                    03. Paste Message, Edit &amp; Copy
                  </h3>
                  <p className="text-sm text-slate-300">
                    Choose English, Hindi, or Telugu, pick your tone, review or fine-tune the reply, and copy it directly to WhatsApp or Instagram.
                  </p>
                </SpatialCard>
              </div>

              <div className="lg:col-span-6 space-y-5 pointer-events-auto">
                <SpatialCard intensity={4} className="p-6">
                  <p className="text-xs font-semibold text-blue-400 mb-2">Indian Commerce Proof</p>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                    Trusted by fast-growing Indian retail teams
                  </h2>
                </SpatialCard>

                <SpatialCard intensity={6} className="p-6 flex flex-col sm:flex-row gap-5 items-start">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700">
                    <img
                      src="/src/assets/images/founder_nimrath_portrait_1797134890044.jpg"
                      alt="Nimrath Kaur, Founder of Nimrath Fashion"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm text-slate-200 leading-relaxed mb-3">
                      &ldquo;Before ReplyPilot AI, our boutique team spent two hours every evening typing the same Hyderabad delivery and exchange terms on Instagram DMs. Now we generate accurate replies in under 5 seconds without ever misquoting a saree price.&rdquo;
                    </p>
                    <div className="text-xs text-slate-400">
                      <span className="font-semibold text-white">Nimrath Kaur</span>
                      <span aria-hidden="true"> · </span>
                      <span>Founder, Nimrath Fashion (Hyderabad)</span>
                    </div>
                  </div>
                </SpatialCard>

                <SpatialCard intensity={6} className="p-6 flex flex-col sm:flex-row gap-5 items-start">
                  <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700">
                    <img
                      src="/src/assets/images/founder_arjun_portrait_1797134890636.jpg"
                      alt="Arjun Reddy, Owner of TechConnect Electronics"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-sm text-slate-200 leading-relaxed mb-3">
                      &ldquo;Switching seamlessly between English and Telugu replies for local customers cut our response delay by 70% across warranty and stock availability inquiries.&rdquo;
                    </p>
                    <div className="text-xs text-slate-400">
                      <span className="font-semibold text-white">Arjun Reddy</span>
                      <span aria-hidden="true"> · </span>
                      <span>Owner, TechConnect Electronics (Secunderabad)</span>
                    </div>
                  </div>
                </SpatialCard>
              </div>
            </div>
          </section>

          {/* Pricing Section (INR) */}
          <section id="pricing" className="max-w-7xl mx-auto px-6 py-14 lg:py-20">
            <SpatialCard intensity={3} className="p-7 mb-8 max-w-2xl pointer-events-auto">
              <p className="text-xs font-semibold text-blue-400 mb-2">Transparent INR Pricing</p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-white mb-3">
                Start free, scale as your daily inquiries grow
              </h2>
              <p className="text-slate-300 text-sm leading-relaxed">
                Every plan includes isolated business knowledge storage and daily Asia/Kolkata quota resets. Paid subscriptions activate only upon verified Razorpay confirmation.
              </p>
            </SpatialCard>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="pointer-events-auto">
                <SpatialCard intensity={7} className="p-7 h-full flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">For solo sellers starting out</p>
                    <h3 className="font-display text-xl font-bold text-white mb-4">Free</h3>
                    <div className="font-mono tabular-nums text-3xl font-bold text-white mb-6">
                      ₹0<span className="text-sm font-normal text-slate-400"> / month</span>
                    </div>
                    <ul className="space-y-3 text-sm text-slate-300 border-t border-slate-800 pt-5">
                      <li className="flex items-center justify-between">
                        <span>Daily AI replies</span>
                        <span className="font-mono font-semibold text-white">10 / day</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Business profiles</span>
                        <span className="font-mono font-semibold text-white">1</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Languages</span>
                        <span className="font-mono font-semibold text-white">EN / HI / TE</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Reply history</span>
                        <span className="font-mono font-semibold text-white">Included</span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? '/dashboard' : '/signup')}
                    className="mt-8 w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {isAuthenticated ? 'Current Workspace' : 'Start Free'}
                  </button>
                </SpatialCard>
              </div>

              <div className="pointer-events-auto">
                <SpatialCard
                  intensity={7}
                  glowColor="rgba(59, 130, 246, 0.28)"
                  className="p-7 h-full flex flex-col justify-between border-blue-500/75 bg-[#0f1d38]/92"
                >
                  <div>
                    <p className="text-xs font-medium text-blue-300 mb-1">For growing D2C &amp; retail stores</p>
                    <h3 className="font-display text-xl font-bold text-white mb-4">Starter</h3>
                    <div className="font-mono tabular-nums text-3xl font-bold text-white mb-6">
                      ₹199<span className="text-sm font-normal text-slate-400"> / month</span>
                    </div>
                    <ul className="space-y-3 text-sm text-slate-200 border-t border-slate-800 pt-5">
                      <li className="flex items-center justify-between">
                        <span>Daily AI replies</span>
                        <span className="font-mono font-semibold text-white">100 / day</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Knowledge base</span>
                        <span className="font-mono font-semibold text-white">Unlimited</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Voice tones</span>
                        <span className="font-mono font-semibold text-white">All 5 tones</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Full reply archive</span>
                        <span className="font-mono font-semibold text-white">Included</span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? '/dashboard/billing' : '/signup')}
                    className="mt-8 w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Choose Starter
                  </button>
                </SpatialCard>
              </div>

              <div className="pointer-events-auto">
                <SpatialCard intensity={7} className="p-7 h-full flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400 mb-1">For high-volume multi-store teams</p>
                    <h3 className="font-display text-xl font-bold text-white mb-4">Pro</h3>
                    <div className="font-mono tabular-nums text-3xl font-bold text-white mb-6">
                      ₹499<span className="text-sm font-normal text-slate-400"> / month</span>
                    </div>
                    <ul className="space-y-3 text-sm text-slate-300 border-t border-slate-800 pt-5">
                      <li className="flex items-center justify-between">
                        <span>Daily AI replies</span>
                        <span className="font-mono font-semibold text-white">500 / day</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Business profiles</span>
                        <span className="font-mono font-semibold text-white">Multi-store</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Customization</span>
                        <span className="font-mono font-semibold text-white">Advanced</span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span>Support tier</span>
                        <span className="font-mono font-semibold text-white">Priority</span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(isAuthenticated ? '/dashboard/billing' : '/signup')}
                    className="mt-8 w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Choose Pro
                  </button>
                </SpatialCard>
              </div>
            </div>
          </section>

          {/* FAQs */}
          <section id="faqs" className="max-w-4xl mx-auto px-6 py-14 lg:py-20">
            <div className="pointer-events-auto">
              <SpatialCard intensity={4} className="p-7 lg:p-9">
                <div className="mb-8">
                  <p className="text-xs font-semibold text-blue-400 mb-2">Frequently Asked Questions</p>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-white">
                    Everything you need to know
                  </h2>
                </div>

                <div className="divide-y divide-slate-800 border-t border-b border-slate-800">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.q} className="py-5">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                        >
                          <span className="font-display text-base font-semibold text-white">
                            {item.q}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <p className="mt-3 text-sm text-slate-300 leading-relaxed pr-8">
                            {item.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </SpatialCard>
            </div>
          </section>

          {/* Quiet Spatial Footer */}
          <footer className="max-w-7xl mx-auto px-6 pt-4 pointer-events-auto">
            <SpatialCard intensity={2} className="px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              <BrandLogo variant="light" />
              <div className="flex items-center gap-6 text-xs text-slate-300">
                <a href="#capabilities" className="hover:text-white transition-colors">
                  Capabilities
                </a>
                <a href="#pricing" className="hover:text-white transition-colors">
                  Pricing
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/login')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              </div>
              <p className="text-xs text-slate-400">
                © {new Date().getFullYear()} ReplyPilot AI · Built for India &amp; Global Commerce
              </p>
            </SpatialCard>
          </footer>
        </main>
      )}

      {/* Live 3D Studio Control Dock across the entire Landing Experience */}
      <StudioControlDock
        preset={cameraPreset}
        onPresetChange={setCameraPreset}
        explodedAmount={explodedAmount}
        onExplodedChange={setExplodedAmount}
        lightingMood={lightingMood}
        onLightingMoodChange={setLightingMood}
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((v) => !v)}
        cinemaMode={cinemaMode}
        onToggleCinemaMode={() => setCinemaMode((v) => !v)}
      />
    </div>
  );
};
