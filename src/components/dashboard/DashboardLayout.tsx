import React, { useState } from 'react';
import {
  BookOpen,
  Box,
  CreditCard,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquarePlus,
  Settings,
  Store,
  X,
} from 'lucide-react';
import type { AppRoute, CameraPreset, LanguageOption, UserProfile } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { ReplyPilot3DScene } from '../three/ReplyPilot3DScene.tsx';
import { StudioControlDock } from '../three/StudioControlDock.tsx';

interface DashboardLayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  profile: UserProfile;
  onSignOut: () => Promise<void>;
  telemetry: {
    faqCount: number;
    productCount: number;
    generationCount: number;
    dailyUsed: number;
    dailyLimit: number;
    activeLanguage: LanguageOption;
    isGenerating: boolean;
  };
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  preset: CameraPreset;
  icon: React.FC<{ className?: string }>;
}> = [
  { route: '/dashboard', label: 'Overview', preset: 'overview', icon: LayoutDashboard },
  { route: '/dashboard/generate', label: 'Reply Studio', preset: 'generate', icon: MessageSquarePlus },
  { route: '/dashboard/gmail', label: 'Gmail Inbox', preset: 'generate', icon: Mail },
  { route: '/dashboard/business', label: 'Business Profile', preset: 'business', icon: Store },
  { route: '/dashboard/knowledge', label: 'Knowledge Base', preset: 'knowledge', icon: BookOpen },
  { route: '/dashboard/history', label: 'History', preset: 'history', icon: History },
  { route: '/dashboard/billing', label: 'Billing & Quota', preset: 'billing', icon: CreditCard },
  { route: '/dashboard/settings', label: 'Settings', preset: 'overview', icon: Settings },
];

const ROUTE_TO_PRESET: Record<string, CameraPreset> = {
  '/dashboard': 'overview',
  '/dashboard/generate': 'generate',
  '/dashboard/gmail': 'generate',
  '/dashboard/business': 'business',
  '/dashboard/knowledge': 'knowledge',
  '/dashboard/history': 'history',
  '/dashboard/billing': 'billing',
  '/dashboard/settings': 'overview',
};

const PRESET_TO_ROUTE: Record<CameraPreset, AppRoute> = {
  overview: '/dashboard',
  generate: '/dashboard/generate',
  business: '/dashboard/business',
  knowledge: '/dashboard/knowledge',
  history: '/dashboard/history',
  billing: '/dashboard/billing',
};

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  currentRoute,
  onNavigate,
  profile,
  onSignOut,
  telemetry,
  children,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [explodedAmount, setExplodedAmount] = useState(0.06);
  const [lightingMood, setLightingMood] = useState<'studio' | 'midnight'>('studio');
  const [manualPreset, setManualPreset] = useState<CameraPreset | null>(null);

  const activePreset = manualPreset ?? ROUTE_TO_PRESET[currentRoute] ?? 'overview';

  const handleSelectRoute = (route: AppRoute) => {
    setManualPreset(null);
    setCinemaMode(false);
    setMobileNavOpen(false);
    onNavigate(route);
  };

  const handleStationSelect = (station: CameraPreset) => {
    setManualPreset(station);
    if (!cinemaMode) {
      onNavigate(PRESET_TO_ROUTE[station]);
    }
  };

  const currentNav = NAV_ITEMS.find((n) => n.route === currentRoute) ?? NAV_ITEMS[0];

  return (
    <div className="relative min-h-screen bg-[#070d1a] flex overflow-x-hidden">
      {/* Persistent Full-Screen 3D Spatial Backdrop */}
      <div className="fixed inset-0 z-0">
        <ReplyPilot3DScene
          preset={activePreset}
          explodedAmount={explodedAmount}
          lightingMood={lightingMood}
          interactive={true}
          onSelectStation={handleStationSelect}
          telemetry={telemetry}
        />
      </div>

      {/* Desktop Sidebar (256px) */}
      {!cinemaMode && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-20 bg-[#0b1426]/95 border-r border-slate-800 text-slate-200">
          <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={() => handleSelectRoute('/')}
              className="cursor-pointer"
              title="Back to ReplyPilot AI home"
            >
              <BrandLogo variant="light" />
            </button>
          </div>

          <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleSelectRoute(item.route)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-800 space-y-3">
            <div className="px-2">
              <p className="text-xs font-semibold text-white truncate">{profile.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">{profile.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileNavOpen && !cinemaMode && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0b1426] border-r border-slate-800 text-slate-200 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <BrandLogo variant="light" />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentRoute === item.route;
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleSelectRoute(item.route)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      isActive ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`relative z-10 flex-1 flex flex-col min-w-0 pointer-events-none ${
          cinemaMode ? '' : 'lg:pl-64'
        }`}
      >
        {/* Top Workspace Bar */}
        <header className="pointer-events-auto sticky top-0 z-20 bg-[#0b1426]/92 border-b border-slate-800 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 text-white">
          <div className="flex items-center gap-3 min-w-0">
            {!cinemaMode && (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open menu"
                className="lg:hidden p-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            <div className="text-sm font-medium text-slate-300 truncate">
              <span>ReplyPilot Studio</span>
              <span className="mx-2 text-slate-600">/</span>
              <span className="text-white font-semibold">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCinemaMode(!cinemaMode)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cinemaMode
                  ? 'bg-blue-600 border-blue-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-blue-500'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{cinemaMode ? 'Return to Panels' : '3D Spatial Inspect'}</span>
            </button>
          </div>
        </header>

        {/* Floating 3D Spatial Panels (open gaps reveal interactive 3D world behind) */}
        {!cinemaMode && (
          <main className="pointer-events-none flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 max-w-7xl w-full mx-auto">
            {children}
          </main>
        )}
      </div>

      {/* Collapsible 3D Control Dock */}
      <StudioControlDock
        preset={activePreset}
        onPresetChange={(p) => setManualPreset(p)}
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
