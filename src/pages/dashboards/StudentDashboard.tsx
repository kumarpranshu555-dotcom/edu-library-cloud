import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Bookmark, CalendarDays, Clock } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { calculateProgressPercent } from '../../utils/filters';
import { computeStudentStats } from '../../utils/stats';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { BookCover } from '../../components/common/BookCover';

export function StudentDashboard() {
  const { currentProfile, books, bookmarks, readingHistory, events } = useAppContext();
  const stats = computeStudentStats(bookmarks, readingHistory, events);

  const bookMap = new Map(books.map((book) => [book.id, book]));
  const inProgressItems = readingHistory
    .filter((item) => item.status === 'In Progress')
    .map((item) => ({ ...item, book: bookMap.get(item.bookId) }))
    .filter((entry) => Boolean(entry.book));

  const recommendedBooks = books.slice(0, 4);
  const nameTokens = currentProfile.name.split(' ');
  const greetingName = /^(Dr\.|Prof\.|Mr\.|Ms\.|Smt\.)$/i.test(nameTokens[0] ?? '')
    ? `${nameTokens[0]} ${nameTokens[1] ?? ''}`.trim()
    : nameTokens[0] ?? 'Student';

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${greetingName}`}
        description={`${currentProfile.semesterOrDesignation} · ${currentProfile.tenantName}. Access course textbooks, saved bookmarks, and semester notices.`}
        actions={
          <>
            <Link
              to="/bookmarks"
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              <span>My Bookmarks</span>
            </Link>
            <Link
              to="/books"
              className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Browse Catalog</span>
            </Link>
          </>
        }
      />

      {/* Student KPI Cards */}
      <section aria-label="Student reading summary" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Books Opened"
          value={stats.booksOpened}
          helperText={`${stats.inProgressCount} currently in progress`}
        />
        <StatCard
          label="Completed Titles"
          value={stats.completedCount}
          helperText="Recorded in semester history"
          accent="blue"
        />
        <StatCard
          label="Saved Bookmarks"
          value={stats.bookmarksCount}
          helperText="With personal revision notes"
        />
        <StatCard
          label="Total Reading Time"
          value={`${stats.totalHours} hrs`}
          helperText="Recorded across active study sessions"
          accent="slate"
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Continue Reading */}
        <section className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0F294A]">Continue Reading</h2>
            <Link to="/history" className="text-xs font-medium text-blue-700 hover:underline">
              Full reading history
            </Link>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {inProgressItems.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                No titles currently in progress. Open any textbook from the catalog to begin.
              </div>
            ) : (
              inProgressItems.map((entry) => {
                const book = entry.book!;
                const pct = calculateProgressPercent(entry.currentPage, entry.totalPages);
                return (
                  <div
                    key={entry.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center gap-4 justify-between"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <BookCover
                        src={book.coverImage}
                        title={book.title}
                        department={book.department}
                        className="h-16 w-12 shrink-0"
                      />
                      <div className="min-w-0">
                        <Link
                          to={`/books/${book.id}`}
                          className="text-sm font-semibold text-[#0F294A] hover:text-blue-700 hover:underline line-clamp-1"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {book.author} · {book.department}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-1.5 w-32 rounded bg-slate-100 overflow-hidden">
                            <div className="h-full bg-blue-600 rounded" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="font-mono text-xs text-slate-600 tabular-nums">
                            Page {entry.currentPage}/{entry.totalPages} ({pct}%)
                          </span>
                        </div>
                      </div>
                    </div>
                    <Link
                      to={`/books/${book.id}`}
                      className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F294A] hover:bg-sky-50 hover:border-blue-300 transition-colors whitespace-nowrap shrink-0"
                    >
                      Resume
                    </Link>
                  </div>
                );
              })
            )}
          </div>

          {/* Recommended Textbooks */}
          <div className="pt-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F294A]">Recommended Course Textbooks</h2>
              <Link to="/books" className="text-xs font-medium text-blue-700 hover:underline">
                View all e-books
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {recommendedBooks.map((book) => (
                <Link
                  key={book.id}
                  to={`/books/${book.id}`}
                  className="bg-white border border-slate-200 rounded-lg p-4 flex gap-3.5 hover:border-blue-300 transition-colors"
                >
                  <BookCover
                    src={book.coverImage}
                    title={book.title}
                    department={book.department}
                    className="h-24 w-18 shrink-0"
                  />
                  <div className="min-w-0 flex flex-col justify-between">
                    <div>
                      <p className="text-xs text-slate-500 truncate">{book.department}</p>
                      <h3 className="mt-0.5 text-sm font-semibold text-[#0F294A] line-clamp-2">
                        {book.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 truncate">{book.author}</p>
                    </div>
                    <p className="text-xs font-mono text-slate-500 tabular-nums">
                      {book.edition} · {book.pages} pp.
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Right Side: Upcoming Events & Quick Links */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F294A]">Upcoming Events & Notices</h2>
              <Link to="/events" className="text-xs font-medium text-blue-700 hover:underline">
                See all
              </Link>
            </div>
            <ul className="mt-4 divide-y divide-slate-200">
              {events.slice(0, 3).map((evt) => (
                <li key={evt.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-xs font-medium text-blue-700">
                    {evt.category} · {evt.date}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 leading-snug">
                    {evt.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{evt.venue}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
            <h2 className="text-base font-semibold text-[#0F294A]">Student Shortcuts</h2>
            <Link
              to="/history"
              className="flex items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-sky-50 hover:text-[#0F294A] transition-colors"
            >
              <Clock className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>View Semester Reading Log</span>
            </Link>
            <Link
              to="/events"
              className="flex items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-sky-50 hover:text-[#0F294A] transition-colors"
            >
              <CalendarDays className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Academic Workshops & Notices</span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
