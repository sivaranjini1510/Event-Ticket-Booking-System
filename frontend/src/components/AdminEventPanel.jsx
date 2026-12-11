import { useState } from 'react';
import { apiRequest } from '../api.js';

const categories = ['concert', 'conference', 'sports', 'theatre'];

function emptyDraft() {
  return {
    eventCode: '',
    name: '',
    venue: '',
    category: 'concert',
    date: '',
    ticketPrice: '',
    seatsAvailable: '',
  };
}

function formatLocalDateTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function draftFromEvent(event) {
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    date: formatLocalDateTime(event.date),
    ticketPrice: String(event.ticketPrice),
    seatsAvailable: String(event.seatsAvailable),
  };
}

function eventPayload(draft, includeSeats) {
  return {
    eventCode: draft.eventCode,
    name: draft.name,
    venue: draft.venue,
    category: draft.category,
    date: new Date(draft.date).toISOString(),
    ticketPrice: Number(draft.ticketPrice),
    ...(includeSeats ? { seatsAvailable: Number(draft.seatsAvailable) } : {}),
  };
}

function EventFields({ draft, onChange, prefix, includeSeats }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-event-code`}>
        Event code
        <input
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-event-code`}
          maxLength={40}
          name="eventCode"
          onChange={onChange}
          required
          value={draft.eventCode}
        />
      </label>
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-event-name`}>
        Event name
        <input
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-event-name`}
          maxLength={120}
          name="name"
          onChange={onChange}
          required
          value={draft.name}
        />
      </label>
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-venue`}>
        Venue
        <input
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-venue`}
          maxLength={120}
          name="venue"
          onChange={onChange}
          required
          value={draft.venue}
        />
      </label>
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-category`}>
        Category
        <select
          className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-category`}
          name="category"
          onChange={onChange}
          required
          value={draft.category}
        >
          {categories.map((category) => (
            <option key={category} value={category}>
              {category[0].toUpperCase() + category.slice(1)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-event-date`}>
        Event date and time
        <input
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-event-date`}
          name="date"
          onChange={onChange}
          required
          type="datetime-local"
          value={draft.date}
        />
      </label>
      <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-ticket-price`}>
        Ticket price
        <input
          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          id={`${prefix}-ticket-price`}
          min="0"
          name="ticketPrice"
          onChange={onChange}
          required
          step="0.01"
          type="number"
          value={draft.ticketPrice}
        />
      </label>
      {includeSeats && (
        <label className="text-sm font-semibold text-slate-700" htmlFor={`${prefix}-seats`}>
          Seats available
          <input
            className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            id={`${prefix}-seats`}
            min="0"
            name="seatsAvailable"
            onChange={onChange}
            required
            step="1"
            type="number"
            value={draft.seatsAvailable}
          />
        </label>
      )}
    </div>
  );
}

export default function AdminEventPanel({
  token,
  events,
  isLoading,
  onMutation,
  onUnauthorized,
}) {
  const [createDraft, setCreateDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(emptyDraft);
  const [seatCounts, setSeatCounts] = useState({});
  const [deleteCandidateId, setDeleteCandidateId] = useState(null);
  const [activeAction, setActiveAction] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function performAction(actionId, successMessage, action, onSuccess) {
    setActiveAction(actionId);
    setError('');
    setNotice('');

    try {
      const result = await action();
      onSuccess?.(result);
      setNotice(successMessage);
      onMutation();
    } catch (actionError) {
      if (actionError.status === 401) {
        onUnauthorized();
        return;
      }
      setError(actionError.message);
    } finally {
      setActiveAction(null);
    }
  }

  function updateDraft(setDraft, event) {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  }

  async function createEvent(event) {
    event.preventDefault();
    await performAction(
      'create',
      'Event created.',
      async () => {
        const result = await apiRequest('/api/events', {
          method: 'POST',
          token,
          body: eventPayload(createDraft, true),
        });
        if (!result?._id) {
          throw new Error('The server returned an invalid event');
        }
        return result;
      },
      () => setCreateDraft(emptyDraft()),
    );
  }

  function beginEdit(event) {
    setEditingId(event._id);
    setEditDraft(draftFromEvent(event));
    setDeleteCandidateId(null);
    setError('');
    setNotice('');
  }

  async function updateEvent(event) {
    event.preventDefault();
    await performAction(
      `update-${editingId}`,
      'Event updated.',
      async () => {
        const result = await apiRequest(`/api/events/${editingId}`, {
          method: 'PUT',
          token,
          body: eventPayload(editDraft, false),
        });
        if (result?._id !== editingId) {
          throw new Error('The server returned an invalid event update');
        }
        return result;
      },
      () => setEditingId(null),
    );
  }

  async function addSeats(event) {
    event.preventDefault();
    const targetEventId = event.currentTarget.dataset.eventId;
    const seats = Number(seatCounts[targetEventId]);
    await performAction(
      `seats-${targetEventId}`,
      'Seats added.',
      async () => {
        const result = await apiRequest(`/api/events/${targetEventId}/add-seats`, {
          method: 'POST',
          token,
          body: { seats },
        });
        if (result?._id !== targetEventId) {
          throw new Error('The server returned an invalid event update');
        }
        return result;
      },
      () => setSeatCounts((current) => ({ ...current, [targetEventId]: '' })),
    );
  }

  async function deleteEvent(eventId) {
    await performAction(
      `delete-${eventId}`,
      'Event deleted.',
      () => apiRequest(`/api/events/${eventId}`, { method: 'DELETE', token }),
      () => setDeleteCandidateId(null),
    );
  }

  return (
    <section aria-labelledby="admin-events-heading" className="mb-14">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Admin tools</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="admin-events-heading">
          Manage events
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Create events, update details, adjust seat counts, and remove events without booking history.
        </p>
      </div>

      {error && (
        <p className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-5 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700" role="status">
          {notice}
        </p>
      )}

      <form className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={createEvent}>
        <h3 className="mb-4 text-lg font-bold text-slate-900">Create an event</h3>
        <EventFields
          draft={createDraft}
          includeSeats
          onChange={(event) => updateDraft(setCreateDraft, event)}
          prefix="create"
        />
        <button
          className="mt-5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={activeAction !== null}
          type="submit"
        >
          {activeAction === 'create' ? 'Creating…' : 'Create event'}
        </button>
      </form>

      <div className="mt-8 space-y-4">
        <h3 className="text-lg font-bold text-slate-900">Upcoming events</h3>
        {isLoading ? (
          <p className="rounded-xl border border-slate-200 px-4 py-6 text-sm text-slate-500" role="status">
            Loading events…
          </p>
        ) : events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-sm text-slate-500">
            No upcoming events to manage.
          </p>
        ) : events.map((event) => {
          const isEditing = editingId === event._id;
          const isDeleting = deleteCandidateId === event._id;

          return (
            <article
              aria-label={`${event.name} management`}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              key={event._id}
            >
              {isEditing ? (
                <form onSubmit={updateEvent}>
                  <h4 className="mb-4 text-base font-bold text-slate-900">Update {event.name}</h4>
                  <EventFields
                    draft={editDraft}
                    onChange={(inputEvent) => updateDraft(setEditDraft, inputEvent)}
                    prefix={`edit-${event._id}`}
                  />
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                      disabled={activeAction !== null}
                      type="submit"
                    >
                      {activeAction === `update-${event._id}` ? 'Saving…' : 'Save event'}
                    </button>
                    <button
                      className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                      onClick={() => setEditingId(null)}
                      type="button"
                    >
                      Cancel edit
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{event.name}</h4>
                      <p className="mt-1 text-sm text-slate-500">
                        {event.eventCode} · {event.venue} · {event.seatsAvailable} seats available
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        disabled={activeAction !== null}
                        onClick={() => beginEdit(event)}
                        type="button"
                      >
                        Edit event
                      </button>
                      <button
                        className="rounded-lg border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                        disabled={activeAction !== null}
                        onClick={() => {
                          setDeleteCandidateId(event._id);
                          setError('');
                          setNotice('');
                        }}
                        type="button"
                      >
                        Delete event
                      </button>
                    </div>
                  </div>

                  <form
                    className="mt-5 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4"
                    data-event-id={event._id}
                    onSubmit={addSeats}
                  >
                    <label className="w-full max-w-xs text-sm font-semibold text-slate-700">
                      Additional seats
                      <input
                        className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                        min="1"
                        onChange={(inputEvent) => setSeatCounts((current) => ({
                          ...current,
                          [event._id]: inputEvent.target.value,
                        }))}
                        required
                        step="1"
                        type="number"
                        value={seatCounts[event._id] ?? ''}
                      />
                    </label>
                    <button
                      className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                      disabled={activeAction !== null}
                      type="submit"
                    >
                      {activeAction === `seats-${event._id}` ? 'Adding…' : 'Add seats'}
                    </button>
                  </form>

                  {isDeleting && (
                    <div
                      aria-label={`Confirm deleting ${event.name}`}
                      className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50 p-4"
                      role="group"
                    >
                      <p className="text-sm font-medium text-rose-800">
                        Delete {event.name}? This cannot be undone.
                      </p>
                      <button
                        className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-60"
                        disabled={activeAction !== null}
                        onClick={() => deleteEvent(event._id)}
                        type="button"
                      >
                        {activeAction === `delete-${event._id}` ? 'Deleting…' : 'Confirm delete'}
                      </button>
                      <button
                        className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-white"
                        disabled={activeAction !== null}
                        onClick={() => setDeleteCandidateId(null)}
                        type="button"
                      >
                        Keep event
                      </button>
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
