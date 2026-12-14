import React, { useEffect } from 'react';
import { ChevronDown, ChevronUp, Compass, Layers, Moon, Sun } from 'lucide-react';
import type { CameraPreset } from '../../types.ts';

interface StudioControlDockProps {
  preset: CameraPreset;
  onPresetChange: (preset: CameraPreset) => void;
  explodedAmount: number;
  onExplodedChange: (value: number) => void;
  lightingMood: 'studio' | 'midnight';
  onLightingMoodChange: (mood: 'studio' | 'midnight') => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  cinemaMode?: boolean;
  onToggleCinemaMode?: () => void;
}

const PRESET_LABELS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'generate', label: 'AI Core' },
  { id: 'business', label: 'Business' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'history', label: 'History' },
  { id: 'billing', label: 'Quota' },
];

export const StudioControlDock: React.FC<StudioControlDockProps> = ({
  preset,
  onPresetChange,
  explodedAmount,
  onExplodedChange,
  lightingMood,
  onLightingMoodChange,
  collapsed,
  onToggleCollapsed,
  cinemaMode = false,
  onToggleCinemaMode,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        onToggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onToggleCollapsed]);

  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(940px,94vw)] pointer-events-none flex flex-col items-center"
    >
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0b1426]/95 border border-slate-700/80 text-xs font-medium text-slate-200 hover:text-white hover:border-blue-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Toggle 3D Controls (H)"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            <span>Show 3D Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Hide 3D Controls</span>
          </>
        )}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto w-full bg-[#0b1426]/95 border border-slate-700/80 rounded-2xl px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <Compass className="w-4 h-4 text-blue-400 shrink-0 mr-1" />
            {PRESET_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPresetChange(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  preset === item.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <label className="flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap">
              <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={explodedAmount}
                onChange={(e) => onExplodedChange(Number(e.target.value))}
                className="w-20 accent-blue-500 cursor-pointer"
                aria-label="Core exploded view slider"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                onLightingMoodChange(lightingMood === 'studio' ? 'midnight' : 'studio')
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-medium text-slate-200 hover:border-blue-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lightingMood === 'studio' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Studio</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-blue-400" />
                  <span>Midnight</span>
                </>
              )}
            </button>

            {onToggleCinemaMode && (
              <button
                type="button"
                onClick={onToggleCinemaMode}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  cinemaMode
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-blue-500/60'
                }`}
              >
                {cinemaMode ? 'Show Panels' : 'Inspect 3D'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
