import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

/**
 * Official EduLibrary Cloud brand mark and wordmark lockup.
 * Uses a transparent-background vector emblem that preserves proportions across desktop and mobile.
 */
export function BrandLogo({
  variant = 'dark',
  size = 'md',
  showTagline = false,
  className = '',
}: BrandLogoProps) {
  const iconDimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';

  const titleClass =
    size === 'sm'
      ? 'text-sm font-bold tracking-tight'
      : size === 'lg'
        ? 'text-xl font-bold tracking-tight'
        : 'text-base font-bold tracking-tight';

  const textColor = variant === 'light' ? 'text-white' : 'text-[#0F294A]';
  const accentColor = variant === 'light' ? 'text-sky-300' : 'text-blue-700';
  const taglineColor = variant === 'light' ? 'text-sky-200/80' : 'text-slate-500';

  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <img
        src="/edulibrary-logo.svg"
        alt="EduLibrary Cloud"
        className={`${iconDimensions} shrink-0 select-none object-contain`}
      />
      <div className="min-w-0 leading-tight">
        <div className={`font-display ${titleClass} ${textColor} whitespace-nowrap truncate`}>
          EduLibrary <span className={accentColor}>Cloud</span>
        </div>
        {showTagline ? (
          <p className={`text-[11px] font-medium ${taglineColor} truncate`}>
            Academic Digital Library
          </p>
        ) : null}
      </div>
    </div>
  );
}
