import React, { useEffect, useRef, useState } from 'react';

interface SpatialCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
  glowColor?: string;
}

type CursorListener = (nx: number, ny: number) => void;
const cursorListeners = new Set<CursorListener>();
let globalCursor = { nx: 0, ny: 0 };
let listenerAttached = false;
let rafScheduled = false;

function handleGlobalPointer(e: PointerEvent) {
  const vw = window.innerWidth || 1;
  const vh = window.innerHeight || 1;
  globalCursor = {
    nx: (e.clientX / vw) * 2 - 1,
    ny: (e.clientY / vh) * 2 - 1,
  };
  if (!rafScheduled) {
    rafScheduled = true;
    requestAnimationFrame(() => {
      rafScheduled = false;
      cursorListeners.forEach((cb) => cb(globalCursor.nx, globalCursor.ny));
    });
  }
}

export const SpatialCard: React.FC<SpatialCardProps> = ({
  children,
  className = '',
  intensity = 6,
  glowColor = 'rgba(59, 130, 246, 0.2)',
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    mx: 50,
    my: 50,
    hovered: false,
  });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const onGlobalMove: CursorListener = (nx, ny) => {
      setTilt((prev) => {
        if (prev.hovered) return prev;
        return {
          ...prev,
          rx: -ny * intensity * 0.55,
          ry: nx * intensity * 0.55,
          tx: -nx * intensity * 0.65,
          ty: -ny * intensity * 0.45,
        };
      });
    };

    cursorListeners.add(onGlobalMove);
    if (!listenerAttached) {
      window.addEventListener('pointermove', handleGlobalPointer, { passive: true });
      listenerAttached = true;
    }

    return () => {
      cursorListeners.delete(onGlobalMove);
      if (cursorListeners.size === 0 && listenerAttached) {
        window.removeEventListener('pointermove', handleGlobalPointer);
        listenerAttached = false;
      }
    };
  }, [intensity]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = (nx - 0.5) * intensity * 2.1;
    const rx = -(ny - 0.5) * intensity * 2.1;
    setTilt({
      rx,
      ry,
      tx: -(nx - 0.5) * intensity * 0.8,
      ty: -(ny - 0.5) * intensity * 0.6,
      mx: Math.round(nx * 100),
      my: Math.round(ny * 100),
      hovered: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({
      rx: -globalCursor.ny * intensity * 0.55,
      ry: globalCursor.nx * intensity * 0.55,
      tx: -globalCursor.nx * intensity * 0.65,
      ty: -globalCursor.ny * intensity * 0.45,
      mx: 50,
      my: 50,
      hovered: false,
    });
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        transform: `perspective(1100px) translate3d(${tilt.tx.toFixed(2)}px, ${tilt.ty.toFixed(2)}px, ${tilt.hovered ? '14px' : '0px'}) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg)`,
        backgroundImage: tilt.hovered
          ? `radial-gradient(460px circle at ${tilt.mx}% ${tilt.my}%, ${glowColor}, transparent 70%)`
          : undefined,
        transition: tilt.hovered
          ? 'transform 90ms cubic-bezier(0.16, 1, 0.3, 1)'
          : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        willChange: 'transform',
      }}
      className={`rounded-2xl bg-[#091224]/86 border border-slate-700/75 shadow-2xl ${className}`}
    >
      {children}
    </div>
  );
};
