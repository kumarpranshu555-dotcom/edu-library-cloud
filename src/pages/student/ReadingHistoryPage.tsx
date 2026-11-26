import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Search, Trash2 } from 'lucide-react';
import type { ReadingStatus } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { calculateProgressPercent, filterReadingHistory } from '../../utils/filters';
import { computeStudentStats } from '../../utils/stats';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { ApiError } from '../../services/api';

export function ReadingHistoryPage() {
  const { books, bookmarks, readingHistory, events, clearReadingHistory } = useAppContext();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ReadingStatus>('All');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  const stats = computeStudentStats(bookmarks, readingHistory, events);
  const filteredHistory = useMemo(
    () => filterReadingHistory(readingHistory, books, search, statusFilter),
    [readingHistory, books, search, statusFilter]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reading History"
        description="Track opened textbooks, page progress, and cumulative study duration across the current academic term."
        actions={
          readingHistory.length > 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          ) : null
        }
      />

      {/* Reading Summary Cards */}
      <section aria-label="Reading history metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Titles Opened" value={stats.booksOpened} helperText="Tracked in current term" />
        <StatCard
          label="Completed"
          value={stats.completedCount}
          helperText="100% pages finished"
          accent="blue"
        />
        <StatCard label="In Progress" value={stats.inProgressCount} helperText="Available to resume" />
        <StatCard
          label="Study Duration"
          value={`${stats.totalHours} hrs`}
          helperText="Cumulative reading time"
          accent="slate"
        />
      </section>

      {/* Search & Status Filter */}
      <section aria-label="History filters" className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="history-search" className="sr-only">
              Search reading history
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="history-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by textbook title, author, or department..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1 self-start">
            {(['All', 'In Progress', 'Completed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white text-[#0F294A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* History Table */}
      {filteredHistory.length === 0 ? (
        <EmptyState
          title={readingHistory.length === 0 ? 'Reading history is empty' : 'No matching reading records'}
          description={
            readingHistory.length === 0
              ? 'Open any book in the catalog and launch the digital reader to record your reading activity.'
              : 'Reset your search or status filter to view all recorded textbooks.'
          }
          icon={<Clock className="h-5 w-5" aria-hidden="true" />}
          actionLabel={readingHistory.length === 0 ? 'Browse E-Books' : 'Reset Filters'}
          onAction={() => {
            if (readingHistory.length === 0) {
              navigate('/books');
            } else {
              setSearch('');
              setStatusFilter('All');
            }
          }}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Textbook & Author</th>
                  <th className="px-4 py-3">Last Accessed</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3 text-right">Time Logged</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredHistory.map((entry) => {
                  const pct = calculateProgressPercent(entry.currentPage, entry.totalPages);
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/books/${entry.book.id}`}
                          className="font-medium text-[#0F294A] hover:text-blue-700 hover:underline"
                        >
                          {entry.book.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {entry.book.author} · {entry.book.department}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {entry.lastReadDate}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="w-36 space-y-1">
                          <div className="flex justify-between font-mono text-[11px] text-slate-600 tabular-nums">
                            <span>
                              p. {entry.currentPage}/{entry.totalPages}
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded ${
                                pct === 100 ? 'bg-emerald-600' : 'bg-blue-600'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {entry.minutesSpent} mins
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={entry.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link
                          to={`/books/${entry.book.id}`}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          {entry.status === 'Completed' ? 'Review' : 'Resume'}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Clear History Confirmation */}
      <Modal
        isOpen={confirmClearOpen}
        onClose={() => {
          setConfirmClearOpen(false);
          setClearError(null);
        }}
        title="Clear Reading History"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm text-slate-700">
          Are you sure you want to clear your reading history? This will permanently remove your
          recorded reading progress for this term.
        </p>
        {clearError ? (
          <div
            role="alert"
            className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
          >
            {clearError}
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              setConfirmClearOpen(false);
              setClearError(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={clearing}
            onClick={async () => {
              setClearError(null);
              setClearing(true);
              try {
                await clearReadingHistory();
                setConfirmClearOpen(false);
              } catch (error) {
                setClearError(
                  error instanceof ApiError ? error.message : 'Unable to clear reading history.'
                );
              } finally {
                setClearing(false);
              }
            }}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-60"
          >
            {clearing ? 'Clearing...' : 'Clear History'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
