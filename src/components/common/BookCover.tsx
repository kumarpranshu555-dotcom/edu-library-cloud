import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverProps {
  src?: string;
  title: string;
  department: string;
  className?: string;
}

export function BookCover({ src, title, department, className = '' }: BookCoverProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col justify-between bg-[#0F294A] text-white p-4 rounded-md border border-slate-200 ${className}`}
      >
        <div className="flex items-center justify-between text-[11px] text-sky-200">
          <span className="truncate">{department}</span>
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-snug line-clamp-3">{title}</p>
          <p className="mt-2 text-[11px] text-sky-200">EduLibrary Press</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-md border border-slate-200 bg-slate-100 ${className}`}>
      <img
        src={src}
        alt={`Book cover for ${title}`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}
