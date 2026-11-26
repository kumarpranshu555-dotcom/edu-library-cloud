import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  helperText?: string;
  accent?: 'navy' | 'blue' | 'slate';
}

export function StatCard({ label, value, helperText, accent = 'navy' }: StatCardProps) {
  const valueColor =
    accent === 'blue'
      ? 'text-blue-700'
      : accent === 'slate'
        ? 'text-slate-900'
        : 'text-[#0F294A]';

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${valueColor}`}>
        {value}
      </p>
      {helperText ? (
        <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
      ) : null}
    </div>
  );
}
