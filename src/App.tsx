import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AuthView } from './components/AuthView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { BillingPage, SettingsPage } from './components/dashboard/BillingSettingsPage.tsx';
import { BusinessProfilePage } from './components/dashboard/BusinessProfilePage.tsx';
import { DashboardLayout } from './components/dashboard/DashboardLayout.tsx';
import { GeneratorPage } from './components/dashboard/GeneratorPage.tsx';
import { GmailInboxPage } from './components/dashboard/GmailInboxPage.tsx';
import { HistoryPage } from './components/dashboard/HistoryPage.tsx';
import { KnowledgeBasePage } from './components/dashboard/KnowledgeBasePage.tsx';
import { OverviewPage } from './components/dashboard/OverviewPage.tsx';
import { generateAIReply } from './lib/apiClient.ts';
import { auth, logOut } from './lib/firebase.ts';
import {
  createFaq,
  createProduct,
  deleteFaq,
  deleteGeneration,
  deleteProduct,
  ensureUserWorkspace,
  fetchFaqs,
  fetchGenerations,
  fetchProducts,
  fetchTodayUsage,
  getKolkataDateKey,
  incrementDailyUsage,
  loadNimrathSampleIntoWorkspace,
  saveBusinessProfile,
  saveGeneration,
  updateFaq,
  updateGenerationFeedback,
  updateGenerationReply,
  updateProduct,
  updateUserProfile,
} from './lib/firestoreService.ts';
import type {
  AppRoute,
  AvailabilityStatus,
  BusinessProfile,
  FaqEntry,
  FeedbackRating,
  GenerationItem,
  LanguageOption,
  ProductItem,
  ResponseLengthOption,
  SubscriptionInfo,
  ToneOption,
  UsageDaily,
  UserProfile,
} from './types.ts';

const VALID_ROUTES = new Set<AppRoute>([
  '/',
  '/login',
  '/signup',
  '/dashboard',
  '/dashboard/generate',
  '/dashboard/gmail',
  '/dashboard/business',
  '/dashboard/knowledge',
  '/dashboard/history',
  '/dashboard/billing',
  '/dashboard/settings',
]);

function normalizeRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (VALID_ROUTES.has(clean as AppRoute)) {
    return clean as AppRoute;
  }
  return '/';
}

function AppContent() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(null);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('');
  const [faqs, setFaqs] = useState<FaqEntry[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [generations, setGenerations] = useState<GenerationItem[]>([]);
  const [usage, setUsage] = useState<UsageDaily>(() => ({
    userId: '',
    dateKey: getKolkataDateKey(),
    count: 0,
  }));

  const [activeLanguage, setActiveLanguage] = useState<LanguageOption>('English');
  const [isGenerating, setIsGenerating] = useState(false);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    if (window.location.pathname !== nextRoute) {
      window.history.pushState({}, '', nextRoute);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadWorkspaceData = useCallback(async (user: User) => {
    setWorkspaceLoading(true);
    setWorkspaceError(null);
    try {
      const { profile: p, subscription: s, businesses: b } =
        await ensureUserWorkspace(user);
      const [faqList, prodList, genList, daily] = await Promise.all([
        fetchFaqs(user.uid),
        fetchProducts(user.uid),
        fetchGenerations(user.uid),
        fetchTodayUsage(user.uid),
      ]);

      setProfile(p);
      setSubscription(s);
      setBusinesses(b);
      if (b.length > 0) {
        setSelectedBusinessId((prev) => prev || b[0].id);
        setActiveLanguage(b[0].defaultLanguage);
      }
      setFaqs(faqList);
      setProducts(prodList);
      setGenerations(genList);
      setUsage(daily);
    } catch (err) {
      console.error('Failed to initialize workspace:', err);
      setWorkspaceError(
        err instanceof Error ? err.message : 'Unable to load your workspace data.',
      );
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        void loadWorkspaceData(user);
      } else {
        setProfile(null);
        setSubscription(null);
        setBusinesses([]);
        setFaqs([]);
        setProducts([]);
        setGenerations([]);
      }
    });
    return unsubscribe;
  }, [loadWorkspaceData]);

  // Protected route guard
  useEffect(() => {
    if (!authReady) return;
    if (!firebaseUser && route.startsWith('/dashboard')) {
      navigate('/login');
    } else if (firebaseUser && (route === '/login' || route === '/signup')) {
      navigate('/dashboard');
    }
  }, [authReady, firebaseUser, route, navigate]);

  const handleSignOut = async () => {
    await logOut();
    navigate('/');
  };

  const activeBusiness =
    businesses.find((b) => b.id === selectedBusinessId) || businesses[0];

  const handleGenerateAndSave = async (params: {
    businessId: string;
    customerMessage: string;
    language: LanguageOption;
    tone: ToneOption;
    responseLength: ResponseLengthOption;
  }): Promise<GenerationItem> => {
    if (!firebaseUser || !subscription) {
      throw new Error('Please sign in to generate replies.');
    }
    if (usage.count >= subscription.dailyLimit) {
      throw new Error(
        `Daily quota limit reached (${subscription.dailyLimit} replies/day).`,
      );
    }
    const targetBiz =
      businesses.find((b) => b.id === params.businessId) || activeBusiness;
    if (!targetBiz) {
      throw new Error('Business profile not found.');
    }

    setIsGenerating(true);
    try {
      const bizFaqs = faqs.filter((f) => f.businessId === targetBiz.id);
      const bizProducts = products.filter((p) => p.businessId === targetBiz.id);

      const aiRes = await generateAIReply({
        customerMessage: params.customerMessage,
        language: params.language,
        tone: params.tone,
        responseLength: params.responseLength,
        businessContext: {
          businessName: targetBiz.businessName,
          businessType: targetBiz.businessType,
          description: targetBiz.description,
          location: targetBiz.location,
          website: targetBiz.website,
          contactInformation: targetBiz.contactInformation,
          deliveryPolicy: targetBiz.deliveryPolicy,
          returnPolicy: targetBiz.returnPolicy,
          refundPolicy: targetBiz.refundPolicy,
          faqs: bizFaqs.map((f) => ({
            question: f.question,
            answer: f.answer,
            category: f.category,
          })),
          products: bizProducts.map((p) => ({
            productName: p.productName,
            description: p.description,
            price: p.price,
            currency: p.currency,
            availabilityStatus: p.availabilityStatus,
            category: p.category,
          })),
        },
      });

      const savedGen = await saveGeneration(firebaseUser.uid, targetBiz.id, {
        customerMessage: params.customerMessage,
        generatedReply: aiRes.reply,
        language: params.language,
        tone: params.tone,
        responseLength: params.responseLength,
        model: aiRes.model,
      });

      const updatedUsage = await incrementDailyUsage(firebaseUser.uid);

      setGenerations((prev) => [savedGen, ...prev]);
      setUsage(updatedUsage);
      return savedGen;
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLoadSample = async () => {
    if (!firebaseUser || !activeBusiness) return;
    await loadNimrathSampleIntoWorkspace(firebaseUser.uid, activeBusiness.id);
    await loadWorkspaceData(firebaseUser);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070d1a] text-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
          <span>Initializing ReplyPilot 3D Studio...</span>
        </div>
      </div>
    );
  }

  if (route === '/') {
    return (
      <LandingPage
        isAuthenticated={Boolean(firebaseUser)}
        onNavigate={navigate}
      />
    );
  }

  if (route === '/login' || route === '/signup') {
    return (
      <AuthView
        mode={route === '/signup' ? 'signup' : 'login'}
        onNavigate={navigate}
      />
    );
  }

  if (!firebaseUser) {
    return <AuthView mode="login" onNavigate={navigate} />;
  }

  if (workspaceLoading || !profile || !subscription || !activeBusiness) {
    return (
      <div className="min-h-screen bg-[#070d1a] text-white flex items-center justify-center p-6">
        {workspaceError ? (
          <div className="max-w-md w-full rounded-2xl bg-[#0f172a] border border-slate-800 p-6 text-center space-y-4">
            <p className="font-display text-lg font-semibold">Workspace Sync Notice</p>
            <p className="text-xs text-rose-300">{workspaceError}</p>
            <button
              type="button"
              onClick={() => void loadWorkspaceData(firebaseUser)}
              className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              Retry Sync
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            <span>Loading business knowledge &amp; 3D workspace...</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <DashboardLayout
      currentRoute={route}
      onNavigate={navigate}
      profile={profile}
      onSignOut={handleSignOut}
      telemetry={{
        faqCount: faqs.length,
        productCount: products.length,
        generationCount: generations.length,
        dailyUsed: usage.count,
        dailyLimit: subscription.dailyLimit,
        activeLanguage,
        isGenerating,
      }}
    >
      {route === '/dashboard' && (
        <OverviewPage
          profile={profile}
          business={activeBusiness}
          faqs={faqs}
          products={products}
          generations={generations}
          subscription={subscription}
          usage={usage}
          onNavigate={navigate}
          onLoadSample={handleLoadSample}
          onQuickGenerate={async ({ customerMessage, language, tone }) =>
            handleGenerateAndSave({
              businessId: activeBusiness.id,
              customerMessage,
              language,
              tone,
              responseLength: 'Medium',
            })
          }
        />
      )}

      {route === '/dashboard/generate' && (
        <GeneratorPage
          businesses={businesses}
          selectedBusinessId={activeBusiness.id}
          onSelectBusinessId={setSelectedBusinessId}
          faqs={faqs}
          products={products}
          subscription={subscription}
          usage={usage}
          activeLanguage={activeLanguage}
          onLanguageChange={setActiveLanguage}
          onGenerate={handleGenerateAndSave}
          onUpdateReplyText={async (generationId, newReply) => {
            await updateGenerationReply(generationId, newReply);
            setGenerations((prev) =>
              prev.map((g) =>
                g.id === generationId ? { ...g, generatedReply: newReply } : g,
              ),
            );
          }}
          onSubmitFeedback={async (
            generationId,
            rating: FeedbackRating,
            feedbackText: string,
          ) => {
            await updateGenerationFeedback(generationId, rating, feedbackText);
            setGenerations((prev) =>
              prev.map((g) =>
                g.id === generationId
                  ? { ...g, feedbackRating: rating, feedbackText }
                  : g,
              ),
            );
          }}
        />
      )}

      {route === '/dashboard/gmail' && (
        <GmailInboxPage
          business={activeBusiness}
          faqs={faqs}
          products={products}
          subscription={subscription}
          usage={usage}
          activeLanguage={activeLanguage}
          onLanguageChange={setActiveLanguage}
          onGenerate={handleGenerateAndSave}
        />
      )}

      {route === '/dashboard/business' && (
        <BusinessProfilePage
          business={activeBusiness}
          onLoadSample={handleLoadSample}
          onSaveBusiness={async (updated) => {
            await saveBusinessProfile(updated, false);
            setBusinesses((prev) =>
              prev.map((b) =>
                b.id === updated.id ? { ...b, ...updated } : b,
              ),
            );
            setActiveLanguage(updated.defaultLanguage);
          }}
        />
      )}

      {route === '/dashboard/knowledge' && (
        <KnowledgeBasePage
          businessId={activeBusiness.id}
          currency={profile.currency}
          faqs={faqs}
          products={products}
          onCreateFaq={async (input) => {
            const created = await createFaq(firebaseUser.uid, activeBusiness.id, input);
            setFaqs((prev) => [created, ...prev]);
          }}
          onUpdateFaq={async (faqId, input) => {
            await updateFaq(faqId, input);
            setFaqs((prev) =>
              prev.map((f) => (f.id === faqId ? { ...f, ...input } : f)),
            );
          }}
          onDeleteFaq={async (faqId) => {
            await deleteFaq(faqId);
            setFaqs((prev) => prev.filter((f) => f.id !== faqId));
          }}
          onCreateProduct={async (input) => {
            const created = await createProduct(
              firebaseUser.uid,
              activeBusiness.id,
              input as {
                productName: string;
                description: string;
                price: number;
                currency: string;
                availabilityStatus: AvailabilityStatus;
                category: string;
              },
            );
            setProducts((prev) => [created, ...prev]);
          }}
          onUpdateProduct={async (productId, input) => {
            await updateProduct(productId, input);
            setProducts((prev) =>
              prev.map((p) => (p.id === productId ? { ...p, ...input } : p)),
            );
          }}
          onDeleteProduct={async (productId) => {
            await deleteProduct(productId);
            setProducts((prev) => prev.filter((p) => p.id !== productId));
          }}
        />
      )}

      {route === '/dashboard/history' && (
        <HistoryPage
          generations={generations}
          onDeleteGeneration={async (id) => {
            await deleteGeneration(id);
            setGenerations((prev) => prev.filter((g) => g.id !== id));
          }}
        />
      )}

      {route === '/dashboard/billing' && (
        <BillingPage subscription={subscription} usage={usage} />
      )}

      {route === '/dashboard/settings' && (
        <SettingsPage
          profile={profile}
          onUpdateProfile={async (updates) => {
            await updateUserProfile(firebaseUser.uid, updates);
            setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
          }}
          onSignOut={handleSignOut}
        />
      )}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
