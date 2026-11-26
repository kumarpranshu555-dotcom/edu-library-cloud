import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import type { BookAvailability, BookDepartment } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { filterAndSortBooks } from '../../utils/filters';
import { PageHeader } from '../../components/common/PageHeader';
import { BookCover } from '../../components/common/BookCover';
import { StatusText } from '../../components/common/StatusText';
import { EmptyState } from '../../components/common/EmptyState';
import {
  CardGridLoadingSkeleton,
  TableLoadingSkeleton,
} from '../../components/common/LoadingSkeleton';

const DEPARTMENTS: Array<'All' | BookDepartment> = [
  'All',
  'Computer Applications',
  'Computer Science',
  'Database Systems',
  'Cloud Computing',
  'Software Engineering',
  'Data Science',
  'Mathematics',
  'Management',
];

export function BooksListPage() {
  const { role, books, tenants, bookmarks, toggleBookmark } = useAppContext();

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState<string>('All');
  const [availability, setAvailability] = useState<'All' | BookAvailability>('All');
  const [tenantId, setTenantId] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'title' | 'recent' | 'popular'>('title');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [isLoading, setIsLoading] = useState(false);

  const bookmarkedIds = useMemo(() => new Set(bookmarks.map((b) => b.bookId)), [bookmarks]);

  const filteredBooks = useMemo(
    () =>
      filterAndSortBooks(books, {
        search,
        department,
        availability,
        tenantId,
        sortBy,
      }),
    [books, search, department, availability, tenantId, sortBy]
  );

  const resetFilters = () => {
    setSearch('');
    setDepartment('All');
    setAvailability('All');
    setTenantId('All');
    setSortBy('title');
  };

  const triggerLoadingPreview = () => {
    setIsLoading(true);
    window.setTimeout(() => setIsLoading(false), 550);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="E-Books Catalog"
        description="Search academic textbooks, reference titles, and department syllabi indexed across EduLibrary Cloud."
        actions={
          <>
            <button
              type="button"
              onClick={triggerLoadingPreview}
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Refresh Catalog</span>
            </button>
            {role !== 'STUDENT' ? (
              <Link
                to="/books/upload"
                className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Upload E-Book</span>
              </Link>
            ) : null}
          </>
        }
      />

      {/* Search & Filter Toolbar */}
      <section aria-label="Catalog filters" className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="books-search" className="sr-only">
              Search books by title, author, or ISBN
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="books-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, author, or ISBN..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="books-department" className="sr-only">
              Filter by department
            </label>
            <select
              id="books-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === 'All' ? 'All Departments' : dept}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="books-availability" className="sr-only">
              Filter by availability
            </label>
            <select
              id="books-availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value as 'All' | BookAvailability)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              <option value="Available">Available</option>
              <option value="Reference Only">Reference Only</option>
              <option value="Archived">Archived</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="books-sort" className="sr-only">
              Sort books
            </label>
            <select
              id="books-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'title' | 'recent' | 'popular')}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              <option value="title">Sort: Title A–Z</option>
              <option value="popular">Sort: Most Read</option>
              <option value="recent">Sort: Recently Added</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-slate-600 tabular-nums">
              Showing <strong className="font-semibold text-slate-900">{filteredBooks.length}</strong>{' '}
              of {books.length} e-books
            </p>
            {role === 'SUPER_ADMIN' ? (
              <div className="flex items-center gap-2">
                <label htmlFor="books-tenant" className="text-xs text-slate-500">
                  Institution:
                </label>
                <select
                  id="books-tenant"
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                >
                  <option value="All">All Colleges</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          <div className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white text-[#0F294A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'table'
                  ? 'bg-white text-[#0F294A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Table</span>
            </button>
          </div>
        </div>
      </section>

      {/* Catalog Content */}
      {isLoading ? (
        viewMode === 'grid' ? (
          <CardGridLoadingSkeleton count={4} />
        ) : (
          <TableLoadingSkeleton rows={6} columns={5} />
        )
      ) : filteredBooks.length === 0 ? (
        <EmptyState
          title="No matching e-books found"
          description="Try adjusting your search keywords, department filter, or availability status."
          actionLabel="Reset All Filters"
          onAction={resetFilters}
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredBooks.map((book) => {
            const isBookmarked = bookmarkedIds.has(book.id);
            return (
              <article
                key={book.id}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div>
                  <Link to={`/books/${book.id}`} className="block">
                    <BookCover
                      src={book.coverImage}
                      title={book.title}
                      department={book.department}
                      className="aspect-[3/4] w-full"
                    />
                  </Link>
                  <div className="mt-3.5">
                    <p className="text-xs text-slate-500 truncate">
                      {book.department} · {book.format}
                    </p>
                    <h2 className="mt-1 text-sm font-semibold text-[#0F294A] line-clamp-2 leading-snug">
                      <Link to={`/books/${book.id}`} className="hover:text-blue-700 hover:underline">
                        {book.title}
                      </Link>
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 truncate">{book.author}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                      ISBN {book.isbn}
                    </p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <StatusText status={book.availability} />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void toggleBookmark(book.id).catch(() => {});
                      }}
                      aria-label={
                        isBookmarked
                          ? `Remove bookmark for ${book.title}`
                          : `Bookmark ${book.title}`
                      }
                      className={`p-1.5 rounded-md border transition-colors ${
                        isBookmarked
                          ? 'border-blue-200 bg-sky-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {isBookmarked ? (
                        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                    <Link
                      to={`/books/${book.id}`}
                      className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-[#0F294A] hover:bg-sky-50 hover:border-blue-300 transition-colors whitespace-nowrap"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Title & Author</th>
                  <th className="px-4 py-3">ISBN</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Pages</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredBooks.map((book) => {
                  const isBookmarked = bookmarkedIds.has(book.id);
                  return (
                    <tr key={book.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <Link
                          to={`/books/${book.id}`}
                          className="font-medium text-[#0F294A] hover:text-blue-700 hover:underline"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">{book.author}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {book.isbn}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {book.department}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                        {book.pages}
                      </td>
                      <td className="px-4 py-3">
                        <StatusText status={book.availability} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void toggleBookmark(book.id).catch(() => {});
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline"
                          >
                            {isBookmarked ? 'Saved' : 'Bookmark'}
                          </button>
                          <span className="text-slate-300" aria-hidden="true">
                            |
                          </span>
                          <Link
                            to={`/books/${book.id}`}
                            className="text-xs font-medium text-[#0F294A] hover:underline"
                          >
                            View
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
