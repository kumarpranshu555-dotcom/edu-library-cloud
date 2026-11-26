import React from 'react';
import { BookOpen } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-sky-50 text-[#0F294A]">
        {icon ?? <BookOpen className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#0F294A]">{title}</h3>
      <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction ? (
        <div className="mt-5">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        </div>
      ) : null}
    </div>
  );
}
