import React from 'react';

interface StatusTextProps {
  status: string;
}

/**
 * Clean unboxed semantic text indicator (no decorative pill bubbles or pulsing dots).
 */
export function StatusText({ status }: StatusTextProps) {
  let colorClass = 'text-slate-700';

  if (status === 'Active' || status === 'Available' || status === 'Completed') {
    colorClass = 'text-emerald-700';
  } else if (status === 'Trial' || status === 'Pending' || status === 'In Progress' || status === 'Reference Only') {
    colorClass = 'text-amber-700';
  } else if (status === 'Suspended' || status === 'Inactive' || status === 'Archived') {
    colorClass = 'text-red-700';
  }

  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${colorClass}`}>
      {status}
    </span>
  );
}
