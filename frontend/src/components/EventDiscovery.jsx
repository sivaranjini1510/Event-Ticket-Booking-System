import { useState } from 'react';

const initialCriteria = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

function formatEventDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function EventCard({ event, bookingEventId, onBook }) {
  const [tickets, setTickets] = useState('1');
  const isBooking = bookingEventId === event._id;

  function submitBooking(formEvent) {
    formEvent.preventDefault();
    onBook(event._id, Number(tickets));
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-950/5">
      <div className="h-2 bg-gradient-to-r from-indigo-500 via-violet-500 to-rose-400" />
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-medium text-slate-400">{event.eventCode}</span>
        </div>
        <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-900">{event.name}</h3>
        <p className="mt-2 text-sm text-slate-500">{event.venue}</p>
        <p className="mt-4 text-sm font-semibold text-slate-700">{formatEventDate(event.date)}</p>
        <div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ticket price</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{Number(event.ticketPrice).toFixed(2)}</p>
          </div>
          <p className="text-sm text-slate-500">
            {event.seatsAvailable} {event.seatsAvailable === 1 ? 'seat' : 'seats'} left
          </p>
        </div>
        <form className="mt-5 flex items-end gap-3" onSubmit={submitBooking}>
          <label className="flex-1 text-sm font-semibold text-slate-700" htmlFor={`tickets-${event._id}`}>
            Tickets
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              id={`tickets-${event._id}`}
              max={event.seatsAvailable}
              min="1"
              onChange={(inputEvent) => setTickets(inputEvent.target.value)}
              required
              type="number"
              value={tickets}
            />
            <span className="sr-only"> for {event.name}</span>
          </label>
          <button
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={event.seatsAvailable < 1 || isBooking}
            type="submit"
          >
            {isBooking ? 'Booking…' : 'Book tickets'}
          </button>
        </form>
      </div>
    </article>
  );
}

export default function EventDiscovery({
  events,
  isLoading,
  error,
  bookingEventId,
  bookingError,
  bookingNotice,
  onBook,
  onSearch,
}) {
  const [criteria, setCriteria] = useState(initialCriteria);

  function updateCriteria(event) {
    const { name, value } = event.target;
    setCriteria((current) => ({ ...current, [name]: value }));
  }

  function submitSearch(event) {
    event.preventDefault();
    onSearch(Object.fromEntries(
      Object.entries(criteria).filter(([, value]) => value !== ''),
    ));
  }

  function clearSearch() {
    setCriteria(initialCriteria);
    onSearch({});
  }

  return (
    <section aria-labelledby="events-heading" className="mt-14">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Make a plan</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="events-heading">
            Upcoming events
          </h2>
        </div>
        <p className="text-sm text-slate-500">Find something worth looking forward to.</p>
      </div>

      <form className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submitSearch}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">
            Event name
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="name"
              onChange={updateCriteria}
              value={criteria.name}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Venue
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="venue"
              onChange={updateCriteria}
              value={criteria.venue}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Category
            <select
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="category"
              onChange={updateCriteria}
              value={criteria.category}
            >
              <option value="">All categories</option>
              <option value="concert">Concert</option>
              <option value="conference">Conference</option>
              <option value="sports">Sports</option>
              <option value="theatre">Theatre</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold text-slate-700">
              From
              <input
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                name="startDate"
                onChange={updateCriteria}
                type="date"
                value={criteria.startDate}
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              To
              <input
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                name="endDate"
                onChange={updateCriteria}
                type="date"
                value={criteria.endDate}
              />
            </label>
          </div>
          <label className="text-sm font-semibold text-slate-700">
            Minimum price
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              min="0"
              name="minPrice"
              onChange={updateCriteria}
              type="number"
              value={criteria.minPrice}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            Maximum price
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              min="0"
              name="maxPrice"
              onChange={updateCriteria}
              type="number"
              value={criteria.maxPrice}
            />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
            type="submit"
          >
            Search events
          </button>
          <button
            className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
            onClick={clearSearch}
            type="button"
          >
            Clear filters
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}
      {bookingError && (
        <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
          {bookingError}
        </p>
      )}
      {bookingNotice && (
        <p className="mt-6 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700" role="status">
          {bookingNotice}
        </p>
      )}

      {isLoading ? (
        <p className="py-12 text-center text-sm font-medium text-slate-500" role="status">Loading events…</p>
      ) : events.length === 0 ? (
        <p className="py-12 text-center text-sm font-medium text-slate-500">No events match these filters.</p>
      ) : (
        <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {events.map((event) => (
            <EventCard
              bookingEventId={bookingEventId}
              event={event}
              key={event._id}
              onBook={onBook}
            />
          ))}
        </div>
      )}
    </section>
  );
}
