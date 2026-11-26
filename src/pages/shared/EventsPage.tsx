import React, { useMemo, useState } from 'react';
import { CalendarDays, MapPin, Plus, Search } from 'lucide-react';
import type { EventCategory, LibraryEvent } from '../../types';
import { useAppContext } from '../../context/AppContext';
import { filterEvents } from '../../utils/filters';
import {
  validateEventForm,
  type EventFormInput,
  type ValidationErrors,
} from '../../utils/validation';
import { PageHeader } from '../../components/common/PageHeader';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { FormField, INPUT_CLASS, INPUT_ERROR_CLASS } from '../../components/common/FormField';
import { ApiError } from '../../services/api';

const CATEGORIES: Array<'All' | EventCategory> = [
  'All',
  'Workshop',
  'Seminar',
  'Exam Resource',
  'Notice',
];

export function EventsPage() {
  const { role, currentProfile, events, addEvent, toggleEventInterest } = useAppContext();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | EventCategory>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<LibraryEvent | null>(null);

  const [newCategory, setNewCategory] = useState<EventCategory>('Workshop');
  const [form, setForm] = useState<EventFormInput>({
    title: '',
    date: '2026-12-15',
    time: '11:00 AM – 12:30 PM',
    venue: '',
    summary: '',
  });
  const [errors, setErrors] = useState<ValidationErrors<keyof EventFormInput>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredEvents = useMemo(
    () => filterEvents(events, search, categoryFilter),
    [events, search, categoryFilter]
  );

  const handleCreateEvent = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);
    const validation = validateEventForm(form);
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    try {
      await addEvent({
        title: form.title.trim(),
        category: newCategory,
        date: form.date,
        time: form.time.trim(),
        venue: form.venue.trim(),
        summary: form.summary.trim(),
        tenantId: role === 'SUPER_ADMIN' ? null : undefined,
      });

      setForm({
        title: '',
        date: '2026-12-15',
        time: '11:00 AM – 12:30 PM',
        venue: '',
        summary: '',
      });
      setErrors({});
      setCreateOpen(false);
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Unable to publish event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events & Announcements"
        description="Institutional workshops, academic seminars, new exam resource notices, and platform maintenance updates."
        actions={
          role !== 'STUDENT' ? (
            <button
              type="button"
              onClick={() => {
                setSubmitError(null);
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Post Announcement</span>
            </button>
          ) : null
        }
      />

      {/* Search & Category Tabs */}
      <section aria-label="Event filters" className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="events-search" className="sr-only">
              Search events and announcements
            </label>
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="events-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search workshops, seminars, venues, or notices..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 p-1 overflow-x-auto">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === category
                    ? 'bg-white text-[#0F294A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filteredEvents.length === 0 ? (
        <EmptyState
          title="No matching events or announcements"
          description="Try clearing your search input or selecting All categories."
          icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
          actionLabel="Reset Filters"
          onAction={() => {
            setSearch('');
            setCategoryFilter('All');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredEvents.map((evt) => (
            <article
              key={evt.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs font-medium text-blue-700">
                  {evt.category} · <span className="font-mono">{evt.date}</span> · {evt.time}
                </p>
                <h2 className="mt-1.5 text-base font-semibold text-[#0F294A] leading-snug">
                  {evt.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{evt.summary}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>{evt.venue}</span>
                  </span>
                  <span>{evt.tenantName}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs text-slate-600 tabular-nums">
                    {evt.rsvpCount} interested
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEvent(evt)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void toggleEventInterest(evt.id).catch(() => {});
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        evt.isInterested
                          ? 'border border-blue-300 bg-sky-50 text-[#0F294A]'
                          : 'bg-[#0F294A] text-white hover:bg-[#163A66]'
                      }`}
                    >
                      {evt.isInterested ? 'Marked Interested' : 'Mark Interested'}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Event Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setSubmitError(null);
        }}
        title="Post Event or Announcement"
        subtitle="Publish a workshop, academic seminar, or campus library notice."
      >
        <form onSubmit={handleCreateEvent} className="space-y-4" noValidate>
          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {submitError}
            </div>
          ) : null}
          <FormField id="evt-title" label="Title" required error={errors.title}>
            <input
              id="evt-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g., Library Orientation for MCA Sem 1"
              className={errors.title ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="evt-category" label="Category">
              <select
                id="evt-category"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as EventCategory)}
                className={INPUT_CLASS}
              >
                <option value="Workshop">Workshop</option>
                <option value="Seminar">Seminar</option>
                <option value="Exam Resource">Exam Resource</option>
                <option value="Notice">Notice</option>
              </select>
            </FormField>

            <FormField id="evt-date" label="Date" required error={errors.date}>
              <input
                id="evt-date"
                type="date"
                value={form.date}
                onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                className={errors.date ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="evt-time" label="Time Window" required error={errors.time}>
              <input
                id="evt-time"
                type="text"
                value={form.time}
                onChange={(e) => setForm((p) => ({ ...p, time: e.target.value }))}
                placeholder="10:30 AM – 12:00 PM"
                className={errors.time ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
            <FormField id="evt-venue" label="Venue / Link" required error={errors.venue}>
              <input
                id="evt-venue"
                type="text"
                value={form.venue}
                onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                placeholder="Seminar Hall A / Digital Portal"
                className={errors.venue ? INPUT_ERROR_CLASS : INPUT_CLASS}
              />
            </FormField>
          </div>

          <FormField id="evt-summary" label="Description" required error={errors.summary}>
            <textarea
              id="evt-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Provide agenda, target audience, and preparation instructions..."
              className={errors.summary ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-[#0F294A] px-4 py-2 text-sm font-medium text-white hover:bg-[#163A66] disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Event Details Modal */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? 'Event Details'}
        subtitle={
          selectedEvent
            ? `${selectedEvent.category} · ${selectedEvent.date} · ${selectedEvent.time}`
            : undefined
        }
      >
        {selectedEvent ? (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700 leading-relaxed">{selectedEvent.summary}</p>
            <dl className="border-t border-slate-200 pt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Venue</dt>
                <dd className="text-slate-900 font-medium">{selectedEvent.venue}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Organizer</dt>
                <dd className="text-slate-900 font-medium">{selectedEvent.organizer}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Institutional Scope</dt>
                <dd className="text-slate-900 font-medium">{selectedEvent.tenantName}</dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
