import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Edit3, Search, Trash2 } from 'lucide-react';
import type { BookmarkItem } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { PageHeader } from '../../components/common/PageHeader';
import { BookCover } from '../../components/common/BookCover';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { FormField, INPUT_CLASS } from '../../components/common/FormField';
import { ApiError } from '../../services/api';

export function BookmarksPage() {
  const { books, bookmarks, updateBookmarkNote, removeBookmark } = useAppContext();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [editing, setEditing] = useState<BookmarkItem | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [pageDraft, setPageDraft] = useState('1');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const enrichedBookmarks = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bookmarks
      .map((item) => {
        const book = bookMap.get(item.bookId);
        return book ? { ...item, book } : null;
      })
      .filter((entry): entry is NonNullable<typeof entry> => {
        if (!entry) return false;
        const matchesDept = department === 'All' || entry.book.department === department;
        const matchesSearch =
          !query ||
          entry.book.title.toLowerCase().includes(query) ||
          entry.book.author.toLowerCase().includes(query) ||
          entry.note.toLowerCase().includes(query);
        return matchesDept && matchesSearch;
      });
  }, [bookmarks, bookMap, search, department]);

  const departments = useMemo(() => {
    const set = new Set(books.map((b) => b.department));
    return ['All', ...Array.from(set)];
  }, [books]);

  const openEditModal = (item: BookmarkItem) => {
    setEditing(item);
    setNoteDraft(item.note);
    setPageDraft(String(item.savedPage));
    setSaveError(null);
  };

  const handleSaveNote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    setSaveError(null);
    setSaving(true);
    try {
      const parsedPage = Math.max(1, Number(pageDraft) || 1);
      await updateBookmarkNote(editing.id, noteDraft.trim(), parsedPage);
      setEditing(null);
    } catch (error) {
      setSaveError(error instanceof ApiError ? error.message : 'Unable to update bookmark.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookmarks"
        description="Saved reference textbooks, page markers, and personal revision notes for your coursework."
        actions={
          <Link
            to="/books"
            className="inline-flex items-center rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
          >
            Browse E-Books
          </Link>
        }
      />

      {/* Filter Bar */}
      <section aria-label="Bookmark filters" className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <label htmlFor="bookmarks-search" className="sr-only">
              Search bookmarks
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="bookmarks-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved titles, authors, or revision notes..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="bookmarks-dept" className="sr-only">
              Filter by department
            </label>
            <select
              id="bookmarks-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-600 focus:outline-none"
            >
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === 'All' ? 'All Departments' : dept}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {enrichedBookmarks.length === 0 ? (
        <EmptyState
          title={bookmarks.length === 0 ? 'No bookmarks saved yet' : 'No matching bookmarks'}
          description={
            bookmarks.length === 0
              ? 'Save textbooks from the E-Books Catalog to keep key chapters and page markers organized.'
              : 'Try clearing your search query or selecting a different department.'
          }
          icon={<Bookmark className="h-5 w-5" aria-hidden="true" />}
          actionLabel={bookmarks.length === 0 ? 'Explore E-Books Catalog' : 'Reset Filters'}
          onAction={() => {
            if (bookmarks.length === 0) {
              navigate('/books');
            } else {
              setSearch('');
              setDepartment('All');
            }
          }}
        />
      ) : (
        <div className="space-y-4">
          {enrichedBookmarks.map((entry) => (
            <article
              key={entry.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row gap-4 justify-between"
            >
              <div className="flex items-start gap-4 min-w-0">
                <Link to={`/books/${entry.book.id}`} className="shrink-0">
                  <BookCover
                    src={entry.book.coverImage}
                    title={entry.book.title}
                    department={entry.book.department}
                    className="h-24 w-18"
                  />
                </Link>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    {entry.book.department} · Saved on{' '}
                    <span className="font-mono">{entry.savedDate}</span> · Page{' '}
                    <span className="font-mono tabular-nums">{entry.savedPage}</span>
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-[#0F294A]">
                    <Link to={`/books/${entry.book.id}`} className="hover:text-blue-700 hover:underline">
                      {entry.book.title}
                    </Link>
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">{entry.book.author}</p>
                  <p className="mt-2.5 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-3 py-2">
                    {entry.note}
                  </p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-end gap-2 shrink-0">
                <Link
                  to={`/books/${entry.book.id}`}
                  className="rounded-md bg-[#0F294A] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#163A66] whitespace-nowrap"
                >
                  Open Book
                </Link>
                <button
                  type="button"
                  onClick={() => openEditModal(entry)}
                  aria-label={`Edit note for ${entry.book.title}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void removeBookmark(entry.id).catch(() => {});
                  }}
                  aria-label={`Remove bookmark for ${entry.book.title}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Edit Note Modal */}
      <Modal
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Bookmark Note"
        subtitle="Update your page marker and study reminder for this title."
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          {saveError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {saveError}
            </div>
          ) : null}
          <FormField id="bm-page" label="Bookmarked Page Number">
            <input
              id="bm-page"
              type="number"
              min={1}
              value={pageDraft}
              onChange={(e) => setPageDraft(e.target.value)}
              className={INPUT_CLASS}
            />
          </FormField>
          <FormField id="bm-note" label="Revision Note">
            <textarea
              id="bm-note"
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write key concepts, exam questions, or chapter reminders..."
              className={INPUT_CLASS}
            />
          </FormField>
          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
