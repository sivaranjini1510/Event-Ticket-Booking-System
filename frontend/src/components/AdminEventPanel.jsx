import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api.js';

const defaultCategory = 'CONCERT_MUSIC_FESTIVAL';

const emptyDraft = {
  eventCode: '',
  name: '',
  description: '',
  imageUrl: '',
  venue: '',
  city: '',
  category: defaultCategory,
  date: '',
  endDateTime: '',
  ticketPrice: '',
  seats: '',
};

function localDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (part) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dateTimeParts(value) {
  const [date = '', time = ''] = (value ?? '').split('T');
  const [hourText = '', minuteText = ''] = time.split(':');
  const hour24 = Number(hourText);
  const hour = hourText ? (hour24 % 12 || 12) : 12;
  return { date, hour: String(hour), minute: minuteText || '00', period: hour24 >= 12 ? 'PM' : 'AM' };
}

function composeDateTime(parts) {
  const hour12 = Number(parts.hour || 12) % 12;
  const hour24 = hour12 + (parts.period === 'PM' ? 12 : 0);
  const hourText = String(hour24).padStart(2, '0');
  const minuteText = String(parts.minute || '00').padStart(2, '0');
  return `${parts.date}T${hourText}:${minuteText}`;
}

function DateTimeField({ id, label, name, value, minDate, onChange, required = false, className = '' }) {
  const parts = dateTimeParts(value);
  function update(changes) {
    onChange(name, composeDateTime({ ...parts, ...changes }));
  }

  return (
    <fieldset className={`min-w-0 ${className}`}>
      <legend className="mb-1.5 text-sm font-semibold text-slate-700">{label}</legend>
      <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1.1fr)_minmax(12rem,0.9fr)]">
        <div>
          <label className="sr-only" htmlFor={`${id}-date`}>{label} date</label>
          <input className="h-11 min-w-0 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id={`${id}-date`} min={minDate} onChange={(event) => update({ date: event.target.value })} required={required} type="date" value={parts.date} />
        </div>
        <div className="flex w-fit max-w-full items-center gap-2">
          <label className="sr-only" htmlFor={`${id}-hour`}>{label} hour</label>
          <input aria-label={`${label} hour`} className="h-11 w-[3.25rem] shrink-0 rounded-lg border border-slate-200 px-1 text-center font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id={`${id}-hour`} max="12" min="1" onChange={(event) => update({ hour: event.target.value })} placeholder="hh" required={required} type="number" value={parts.hour} />
          <span aria-hidden="true" className="font-semibold text-slate-400">:</span>
          <label className="sr-only" htmlFor={`${id}-minute`}>{label} minute</label>
          <input aria-label={`${label} minute`} className="h-11 w-[3.25rem] shrink-0 rounded-lg border border-slate-200 px-1 text-center font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id={`${id}-minute`} max="59" min="0" onChange={(event) => update({ minute: event.target.value })} placeholder="mm" required={required} type="number" value={parts.minute} />
          <label className="sr-only" htmlFor={`${id}-period`}>{label} AM or PM</label>
          <select aria-label={`${label} AM or PM`} className="h-11 w-[4.25rem] shrink-0 rounded-lg border border-slate-200 bg-white px-2 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" id={`${id}-period`} onChange={(event) => update({ period: event.target.value })} value={parts.period}>
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
      <p className="mt-1 text-xs font-medium text-slate-500">Time shown in 12-hour format.</p>
    </fieldset>
  );
}

function eventPayload(draft, category, updating = false) {
  const seats = Number(draft.seats);
  return {
    eventCode: draft.eventCode.trim(),
    name: draft.name.trim(),
    description: draft.description.trim(),
    imageUrl: draft.imageUrl.trim(),
    venue: draft.venue.trim(),
    city: draft.city.trim(),
    category: draft.category,
    categoryDetails: Object.fromEntries(Object.entries(draft.categoryDetails ?? {}).map(([key, value]) => {
      const field = category?.fields.find((item) => item.name === key);
      if (field?.type === 'string[]') return [key, value.split(',').map((entry) => entry.trim()).filter(Boolean)];
      if (field?.type === 'number') return [key, Number(value)];
      return [key, value];
    })),
    date: new Date(draft.date).toISOString(),
    startDateTime: new Date(draft.date).toISOString(),
    endDateTime: draft.endDateTime ? new Date(draft.endDateTime).toISOString() : null,
    ticketPrice: Number(draft.ticketPrice),
    totalSeats: seats,
    ...(updating ? {} : { seatsAvailable: seats }),
  };
}

export default function AdminEventPanel({ token, onMutation, onUnauthorized, onStatsLoaded, refreshKey = 0, view = 'manage' }) {
  const [draft, setDraft] = useState(emptyDraft);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categoryGroups, setCategoryGroups] = useState([]);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [editingEventId, setEditingEventId] = useState(null);
  const [seatDrafts, setSeatDrafts] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      apiRequest('/api/events/categories', { token, signal: controller.signal }),
      apiRequest('/api/admin/stats', { token, signal: controller.signal }),
      apiRequest('/api/events/mine', { token, signal: controller.signal }),
    ])
      .then(([groups, stats, ownedEvents]) => {
        setCategoryGroups(Array.isArray(groups) ? groups.filter((group) => Array.isArray(group.categories)) : []);
        if (stats && !Array.isArray(stats)) {
          setDashboardStats(stats);
          onStatsLoaded?.(stats);
        }
        setEvents(Array.isArray(ownedEvents) ? ownedEvents : []);
      })
      .catch((requestError) => {
        if (requestError.name !== 'AbortError' && requestError.status === 401) onUnauthorized();
      });
    return () => controller.abort();
  }, [token, onUnauthorized, onStatsLoaded, refreshKey]);

  const categoryOptions = useMemo(() => categoryGroups.flatMap((group) => group.categories ?? []), [categoryGroups]);
  const selectedCategory = categoryOptions.find(({ value }) => value === draft.category);

  function updateDraft(event) {
    const { name, value } = event.target;
    if (name.startsWith('categoryDetails.')) {
      const field = name.slice('categoryDetails.'.length);
      setDraft((current) => ({ ...current, categoryDetails: { ...current.categoryDetails, [field]: value } }));
      return;
    }
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function updateDateTime(name, value) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  async function createEvent(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError('');
    setNotice('');

    try {
      const result = await apiRequest(editingEventId ? `/api/events/${editingEventId}` : '/api/events', {
        method: editingEventId ? 'PUT' : 'POST',
        token,
        body: eventPayload(draft, selectedCategory, Boolean(editingEventId)),
      });
      if (!result?._id) {
        throw new Error('The server returned an invalid event');
      }
      setDraft(emptyDraft);
      setNotice(editingEventId ? 'Event updated.' : 'Event created.');
      setEditingEventId(null);
      onMutation();
    } catch (requestError) {
      if (requestError.status === 401) {
        onUnauthorized();
        return;
      }
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function beginEdit(event) {
    const categoryDetails = Object.fromEntries(Object.entries(event.categoryDetails ?? {}).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(', ') : value,
    ]));
    setDraft({
      ...emptyDraft,
      eventCode: event.eventCode,
      name: event.name,
      description: event.description ?? '',
      imageUrl: event.imageUrl ?? '',
      venue: event.venue,
      city: event.city,
      category: event.category,
      date: localDateTime(event.startDateTime ?? event.date),
      endDateTime: event.endDateTime ? localDateTime(event.endDateTime) : '',
      ticketPrice: String(event.ticketPrice),
      seats: String(event.totalSeats),
      categoryDetails,
    });
    setEditingEventId(event._id);
    setNotice('');
    setError('');
  }

  async function addSeats(eventId) {
    const seats = Number(seatDrafts[eventId]);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Enter a positive whole number of seats to add.');
      return;
    }
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/events/${eventId}/add-seats`, { method: 'POST', token, body: { seats } });
      setNotice('Seats added.');
      setSeatDrafts((current) => ({ ...current, [eventId]: '' }));
      onMutation();
    } catch (requestError) {
      if (requestError.status === 401) onUnauthorized();
      else setError(requestError.message);
    }
  }

  async function deleteEvent(event) {
    if (!window.confirm(`Delete ${event.name}? Events with booking history cannot be deleted.`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/events/${event._id}`, { method: 'DELETE', token });
      setNotice('Event deleted.');
      onMutation();
    } catch (requestError) {
      if (requestError.status === 401) onUnauthorized();
      else setError(requestError.message);
    }
  }

  return (
    <section aria-labelledby="admin-events-heading" className="mb-14">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Admin tools</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="admin-events-heading">
          {view === 'upcoming' ? 'Upcoming events' : 'Create events'}
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          {view === 'upcoming'
            ? 'Upcoming events you created. Edit an event to update its details.'
            : 'Create an event and manage its ticket inventory. Ticket booking is reserved for attendees.'}
        </p>
      </div>

      {view === 'manage' && dashboardStats && (
        <dl aria-label="Admin dashboard statistics" className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ['Total events', dashboardStats.totalEvents],
            ['Tickets sold', dashboardStats.ticketsSold],
            ['Revenue', new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(dashboardStats.revenue)],
            ['Upcoming events', dashboardStats.upcomingEvents],
          ].map(([label, value]) => (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}>
              <dt className="text-sm font-medium text-slate-500">{label}</dt>
              <dd className="mt-2 text-2xl font-bold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}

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

      {view === 'manage' && <form className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={createEvent}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-code">
            Event code
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-code"
              maxLength={40}
              name="eventCode"
              onChange={updateDraft}
              required
              value={draft.eventCode}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-name">
            Event name
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-name"
              maxLength={120}
              name="name"
              onChange={updateDraft}
              required
              value={draft.name}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-venue">
            Venue
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-venue"
              maxLength={120}
              name="venue"
              onChange={updateDraft}
              required
              value={draft.venue}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-category">
            Category
            <select
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-category"
              name="category"
              onChange={updateDraft}
              value={draft.category}
            >
              {categoryGroups.map((group) => (
                <optgroup key={group.name} label={group.name}>
                  {group.categories.map((category) => (
                    <option key={category.value} value={category.value}>{category.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-city">
            City
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-city"
              maxLength={100}
              name="city"
              onChange={updateDraft}
              required
              value={draft.city}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2" htmlFor="create-event-description">
            Description
            <textarea
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-description"
              maxLength={2000}
              name="description"
              onChange={updateDraft}
              rows={2}
              value={draft.description}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700 sm:col-span-2" htmlFor="create-event-image-url">
            Image URL
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-image-url"
              maxLength={2048}
              name="imageUrl"
              onChange={updateDraft}
              type="url"
              value={draft.imageUrl}
            />
          </label>
          <DateTimeField className="sm:col-span-2" id="create-event-date" label="Event date and time" name="date" onChange={updateDateTime} required value={draft.date} />
          {draft.categoryDetails?.isMultiDay && (
            <DateTimeField className="sm:col-span-2" id="create-event-end-date" label="Event end date and time" minDate={dateTimeParts(draft.date).date} name="endDateTime" onChange={updateDateTime} required value={draft.endDateTime} />
          )}
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-price">
            Ticket price
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-price"
              min="0"
              name="ticketPrice"
              onChange={updateDraft}
              required
              step="0.01"
              type="number"
              value={draft.ticketPrice}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-seats">
            Total seats
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-seats"
              min="1"
              name="seats"
              onChange={updateDraft}
              required
              step="1"
              type="number"
              value={draft.seats}
            />
          </label>
        </div>
        {selectedCategory && (
          <fieldset className="mt-5 rounded-xl border border-slate-200 p-4">
            <legend className="px-2 text-sm font-semibold text-slate-700">{selectedCategory.label} details</legend>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {selectedCategory.fields.map((field) => (
                <label className="text-sm font-semibold text-slate-700" htmlFor={`category-${field.name}`} key={field.name}>
                  {field.name}{field.required ? ' *' : ''}
                  {field.type === 'enum' ? (
                    <select
                      className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal"
                      id={`category-${field.name}`}
                      name={`categoryDetails.${field.name}`}
                      onChange={updateDraft}
                      required={field.required}
                      value={draft.categoryDetails?.[field.name] ?? ''}
                    >
                      <option value="">Select…</option>
                      {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : field.type === 'boolean' ? (
                    <input
                      checked={Boolean(draft.categoryDetails?.[field.name])}
                      className="ml-2"
                      id={`category-${field.name}`}
                      name={`categoryDetails.${field.name}`}
                      onChange={(event) => setDraft((current) => ({ ...current, categoryDetails: { ...current.categoryDetails, [field.name]: event.target.checked } }))}
                      type="checkbox"
                    />
                  ) : (
                    <input
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal"
                      id={`category-${field.name}`}
                      min={field.type === 'number' ? 0 : undefined}
                      name={`categoryDetails.${field.name}`}
                      onChange={updateDraft}
                      required={field.required}
                      type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'}
                      value={draft.categoryDetails?.[field.name] ?? ''}
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <button
          className="mt-5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? 'Saving…' : editingEventId ? 'Save event' : 'Create event'}
        </button>
        {editingEventId && (
          <button className="ml-3 rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600" onClick={() => { setEditingEventId(null); setDraft(emptyDraft); }} type="button">
            Stop editing
          </button>
        )}
      </form>}
      {view === 'upcoming' && <div className="mt-8 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[800px] text-left text-sm">
          <caption className="px-5 py-4 text-left text-lg font-bold" id="upcoming">Your upcoming events</caption>
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-5 py-3">Event</th><th className="px-4 py-3">City</th><th className="px-4 py-3">Starts</th><th className="px-4 py-3">Seats</th><th className="px-4 py-3">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {events.map((event) => (
              <tr key={event._id}>
                <td className="px-5 py-4"><span className="font-semibold">{event.name}</span><span className="block text-xs text-slate-500">{event.eventCode}</span></td>
                <td className="px-4 py-4">{event.city}</td>
                <td className="px-4 py-4">{new Date(event.startDateTime ?? event.date).toLocaleDateString()}</td>
                <td className="px-4 py-4">{event.seatsAvailable} / {event.totalSeats}</td>
                <td className="px-4 py-4">
                  <div className="flex items-center gap-2">
                    <button className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold" onClick={() => beginEdit(event)} type="button">Edit</button>
                    <input
                      aria-label={`Seats to add for ${event.name}`}
                      className="w-20 rounded border border-slate-200 px-2 py-1"
                      min="1"
                      onChange={(inputEvent) => setSeatDrafts((current) => ({ ...current, [event._id]: inputEvent.target.value }))}
                      step="1"
                      type="number"
                      value={seatDrafts[event._id] ?? ''}
                    />
                    <button aria-label={`Add seats for ${event.name}`} className="rounded border border-slate-200 px-2 py-1 text-xs font-semibold" onClick={() => addSeats(event._id)} type="button">Add seats</button>
                    <button aria-label={`Delete ${event.name}`} className="rounded border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-700" onClick={() => deleteEvent(event)} type="button">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {events.length === 0 && <tr><td className="px-5 py-8 text-center text-slate-500" colSpan={5}>No events are available to manage.</td></tr>}
          </tbody>
        </table>
      </div>}
    </section>
  );
}
