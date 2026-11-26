import React from 'react';

export function TableLoadingSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div
      className="bg-white border border-slate-200 rounded-lg overflow-hidden"
      role="status"
      aria-label="Loading records"
    >
      <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex gap-4">
        {Array.from({ length: columns }).map((_, idx) => (
          <div key={idx} className="h-3.5 bg-slate-200 rounded w-24 animate-pulse" />
        ))}
      </div>
      <div className="divide-y divide-slate-200">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="px-5 py-3.5 flex items-center gap-4">
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div
                key={colIdx}
                className={`h-4 bg-slate-100 rounded animate-pulse ${
                  colIdx === 0 ? 'w-44' : 'w-24'
                }`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardGridLoadingSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
      role="status"
      aria-label="Loading catalog items"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white border border-slate-200 rounded-lg overflow-hidden p-4 space-y-3"
        >
          <div className="aspect-[3/4] bg-slate-100 rounded animate-pulse" />
          <div className="h-4 bg-slate-200 rounded w-4/5 animate-pulse" />
          <div className="h-3 bg-slate-100 rounded w-3/5 animate-pulse" />
          <div className="h-3 bg-slate-100 rounded w-2/5 animate-pulse" />
        </div>
      ))}
    </div>
  );
}
