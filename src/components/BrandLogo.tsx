import React from 'react';

interface BrandLogoProps {
  className?: string;
  variant?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  variant = 'light',
}) => {
  const textColor = variant === 'light' ? 'text-white' : 'text-slate-900';
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill="#0F172A" />
        <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#2563EB" strokeOpacity="0.45" strokeWidth="1.5" />
        <path
          d="M9 12.5C9 10.567 10.567 9 12.5 9H23.5C25.433 9 27 10.567 27 12.5V20.5C27 22.433 25.433 24 23.5 24H16.2L11.4 27.6C10.74 28.095 9.8 27.624 9.8 26.8V23.82C9.31 23.36 9 22.71 9 22V12.5Z"
          fill="#1D4ED8"
        />
        <path
          d="M18 12.6L19.15 15.35L21.9 16.5L19.15 17.65L18 20.4L16.85 17.65L14.1 16.5L16.85 15.35L18 12.6Z"
          fill="#FFFFFF"
        />
      </svg>
      <span className={`font-display text-lg font-bold tracking-tight ${textColor}`}>
        ReplyPilot AI
      </span>
    </span>
  );
};
