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

function eventPayload(draft, category) {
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
    seatsAvailable: seats,
  };
}

export default function AdminEventPanel({ token, onMutation, onUnauthorized }) {
  const [draft, setDraft] = useState(emptyDraft);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categoryGroups, setCategoryGroups] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/api/events/categories', { token, signal: controller.signal })
      .then((groups) => setCategoryGroups(Array.isArray(groups) ? groups.filter((group) => Array.isArray(group.categories)) : []))
      .catch((requestError) => {
        if (requestError.name !== 'AbortError' && requestError.status === 401) onUnauthorized();
      });
    return () => controller.abort();
  }, [token, onUnauthorized]);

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

  async function createEvent(event) {
    event.preventDefault();
    setIsSubmitting(true);
    setError('');
    setNotice('');

    try {
      const result = await apiRequest('/api/events', {
        method: 'POST',
        token,
        body: eventPayload(draft, selectedCategory),
      });
      if (!result?._id) {
        throw new Error('The server returned an invalid event');
      }
      setDraft(emptyDraft);
      setNotice('Event created.');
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

  return (
    <section aria-labelledby="admin-events-heading" className="mb-14">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Admin tools</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="admin-events-heading">
          Create events
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Admin accounts can publish and manage event inventory. Ticket booking is reserved for attendees.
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
          <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-date">
            Event date and time
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id="create-event-date"
              name="date"
              onChange={updateDraft}
              required
              type="datetime-local"
              value={draft.date}
            />
          </label>
          {draft.categoryDetails?.isMultiDay && (
            <label className="text-sm font-semibold text-slate-700" htmlFor="create-event-end-date">
              Event end date and time
              <input
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                id="create-event-end-date"
                min={draft.date}
                name="endDateTime"
                onChange={updateDraft}
                required
                type="datetime-local"
                value={draft.endDateTime}
              />
            </label>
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
          {isSubmitting ? 'Creating…' : 'Create event'}
        </button>
      </form>
    </section>
  );
}
