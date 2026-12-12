import { useState } from 'react';

const initialCriteria = {
  q: '',
  category: '',
  city: '',
  fromDate: '',
  toDate: '',
  minPrice: '',
  maxPrice: '',
  availableOnly: '',
  sort: 'startDateTime',
  order: 'asc',
};

export const categoryImages = {
  CONCERT_MUSIC_FESTIVAL: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1000&q=80',
  COMEDY_STAGE_SHOW: 'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1000&q=80',
  NIGHTLIFE_CELEBRATION: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1000&q=80',
  CULTURAL_FESTIVAL: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1000&q=80',
  SPORTS: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1000&q=80',
  EXPERIENCE_ATTRACTION: 'https://images.unsplash.com/photo-1530789253388-582c481c54b0?auto=format&fit=crop&w=1000&q=80',
  WORKSHOP_CLASS: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80',
  CONFERENCE_SUMMIT: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80',
  ONLINE_HYBRID: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80',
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

function formatCategory(value = 'Event') {
  const labels = {
    CONCERT_MUSIC_FESTIVAL: 'Concerts & Music Festivals',
    COMEDY_STAGE_SHOW: 'Comedy & Stage Shows',
    NIGHTLIFE_CELEBRATION: 'Nightlife & Celebration',
    CULTURAL_FESTIVAL: 'Cultural Festivals',
    SPORTS: 'Sports',
    EXPERIENCE_ATTRACTION: 'Experiences & Attractions',
    WORKSHOP_CLASS: 'Workshops & Classes',
    CONFERENCE_SUMMIT: 'Conferences & Summits',
    ONLINE_HYBRID: 'Online & Hybrid',
  };
  if (labels[value]) return labels[value];
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function EventCard({ event, bookingEventId, onBook, canBook, attendee }) {
  const [tickets, setTickets] = useState('1');
  const [brokenImageUrls, setBrokenImageUrls] = useState([]);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [checkout, setCheckout] = useState({
    fullName: attendee?.name ?? '', email: attendee?.email ?? '', phoneNumber: '', ticketType: 'GENERAL', preferredSeating: '',
    participantDetails: '', sessionSelection: '', visitDate: '', timeSlot: '',
    organizationName: '', designation: '', participationMode: 'Online', paymentMethod: 'demo_card',
  });
  const isBooking = bookingEventId === event._id;
  const hasStarted = new Date(event.date).getTime() <= Date.now();
  const restrictedAge = Number(event.categoryDetails?.ageLimit ?? 0);
  const maxTickets = Math.min(event.seatsAvailable, event.maxTicketsPerBooking ?? 10);
  const ticketMultiplier = { GENERAL: 1, VIP: 1.75, PREMIUM: 2.5 }[checkout.ticketType];
  const unitPrice = Math.round(Number(event.ticketPrice) * ticketMultiplier * 100) / 100;
  const totalPrice = Math.round(unitPrice * Number(tickets || 0) * 100) / 100;
  const isExperience = event.category === 'EXPERIENCE_ATTRACTION';
  const isWorkshop = event.category === 'WORKSHOP_CLASS';
  const isConference = event.category === 'CONFERENCE_SUMMIT';
  const isOnline = event.category === 'ONLINE_HYBRID';
  const reservedSeats = event.reservedSeats ?? [];
  const occupiedSeats = new Set(reservedSeats);
  let legacyOccupied = Math.max(0, event.totalSeats - event.seatsAvailable - reservedSeats.length);
  for (let seatNumber = 1; seatNumber <= event.totalSeats && legacyOccupied > 0; seatNumber += 1) {
    const seatId = `S${seatNumber}`;
    if (!occupiedSeats.has(seatId)) {
      occupiedSeats.add(seatId);
      legacyOccupied -= 1;
    }
  }
  const imageCandidates = [event.imageUrl, categoryImages[event.category]].filter(Boolean);
  const imageUrl = imageCandidates.find((candidate) => !brokenImageUrls.includes(candidate));

  function submitBooking(formEvent) {
    formEvent.preventDefault();
    if (canBook) {
      setSelectedSeats([]);
      setShowConfirmation(true);
    }
  }

  function updateCheckout(inputEvent) {
    const { name, value } = inputEvent.target;
    setCheckout((current) => ({ ...current, [name]: value }));
  }

  function completeBooking(formEvent) {
    formEvent.preventDefault();
    const additionalDetails = Object.fromEntries(
      ['participantDetails', 'sessionSelection', 'visitDate', 'timeSlot', 'organizationName', 'designation', 'participationMode']
        .filter((key) => checkout[key])
        .map((key) => [key, checkout[key]]),
    );
    setShowConfirmation(false);
    onBook(event._id, { ...checkout, tickets: Number(tickets), selectedSeats, additionalDetails, ageConfirmed });
  }

  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-xl hover:shadow-indigo-950/5">
      {imageUrl ? (
        <img
          alt=""
          className="h-44 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          onError={() => setBrokenImageUrls((current) => [...current, imageUrl])}
          src={imageUrl}
        />
      ) : (
        <div className="relative grid h-44 place-items-center overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-900 to-violet-800">
          <div className="absolute -right-10 -top-20 h-52 w-52 rounded-full bg-fuchsia-400/20 blur-2xl" />
          <div className="absolute -bottom-24 -left-8 h-48 w-48 rounded-full bg-indigo-300/20 blur-2xl" />
          <span className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/20 bg-white/10 text-2xl font-black text-white shadow-lg backdrop-blur">
            {formatCategory(event.category).slice(0, 1)}
          </span>
        </div>
      )}
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-indigo-700">
            {formatCategory(event.category)}
          </span>
          <span className="text-xs font-medium text-slate-400">{event.eventCode}</span>
        </div>
        <h3 className="mt-4 text-xl font-bold tracking-tight text-slate-900">{event.name}</h3>
        <p className="mt-2 text-sm text-slate-500">{event.venue}</p>
        {event.description && (
          <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{event.description}</p>
        )}
        {restrictedAge > 0 && <p className="mt-2 text-sm font-semibold text-amber-700">Age limit: {restrictedAge}+</p>}
        {event.categoryDetails?.dressCode && <p className="mt-1 text-sm text-slate-600">Dress code: {event.categoryDetails.dressCode}</p>}
        <p className="mt-4 text-sm font-semibold text-slate-700">{formatEventDate(event.date)}</p>
        <div className="mt-6 flex items-end justify-between border-t border-slate-100 pt-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Ticket price</p>
            <p className="mt-1 text-lg font-bold text-slate-900">{Number(event.ticketPrice).toFixed(2)}</p>
          </div>
          <p className="text-sm text-slate-500">
            {event.seatsAvailable === 0
              ? 'SOLD OUT'
              : `${event.seatsAvailable} ${event.seatsAvailable === 1 ? 'seat' : 'seats'} left`}
          </p>
        </div>
        {canBook ? (
          <form className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-3" onSubmit={submitBooking}>
          <div className="min-w-0 text-sm font-semibold text-slate-700">
            Tickets
            <span className="mt-1.5 flex h-11 w-fit items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm transition focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100">
              <button
                aria-label={`Remove one ticket for ${event.name}`}
                className="grid h-9 w-9 place-items-center rounded-lg text-lg font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:text-slate-300"
                disabled={Number(tickets) <= 1}
                onClick={() => setTickets((count) => String(Math.max(1, Number(count) - 1)))}
                type="button"
              >−</button>
              <input
                aria-label={`Tickets for ${event.name}`}
                className="w-10 border-0 bg-transparent p-0 text-center font-semibold text-slate-900 outline-none focus:ring-0 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                id={`tickets-${event._id}`}
                max={maxTickets}
                min="1"
                onChange={(inputEvent) => setTickets(inputEvent.target.value)}
                required
                type="number"
                value={tickets}
              />
              <button
                aria-label={`Add one ticket for ${event.name}`}
                className="grid h-9 w-9 place-items-center rounded-lg text-lg font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:text-slate-300"
                disabled={Number(tickets) >= maxTickets}
                onClick={() => setTickets((count) => String(Math.min(maxTickets, Number(count) + 1)))}
                type="button"
              >+</button>
            </span>
          </div>
          <p className="col-span-2 mt-1 border-t border-slate-100 pt-3 text-right text-sm font-semibold tabular-nums text-slate-700" aria-live="polite">
            Total: ₹{totalPrice.toFixed(2)}
          </p>
          <button
            className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-xl bg-indigo-600 px-4 text-sm font-bold text-white shadow-sm shadow-indigo-200 transition-colors transition-shadow hover:bg-indigo-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-200 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            disabled={event.seatsAvailable < 1 || hasStarted || isBooking || Number(tickets) > maxTickets}
            type="submit"
          >
            {isBooking ? 'Booking…' : hasStarted ? 'Event started' : event.seatsAvailable === 0 ? 'Sold out' : 'Book tickets'}
          </button>
          </form>
        ) : (
          <p className="mt-5 border-t border-slate-100 pt-4 text-sm font-medium text-slate-500">
            Event listing
          </p>
        )}
      </div>
      {showConfirmation && (
        <div aria-labelledby={`confirm-booking-${event._id}`} aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="dialog">
          <form className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onSubmit={completeBooking}>
            <h3 className="text-xl font-bold" id={`confirm-booking-${event._id}`}>Complete your booking</h3>
            <p className="mt-1 text-sm text-slate-600">{event.name} · {tickets} {Number(tickets) === 1 ? 'ticket' : 'tickets'}</p>
            <section aria-label="Choose seats" className="mt-5 rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-semibold text-slate-900">Choose your seats</h4>
                  <p className="mt-1 text-sm text-slate-500">Select {tickets} {Number(tickets) === 1 ? 'seat' : 'seats'}.</p>
                </div>
                <div aria-label="Seat availability legend" className="flex gap-3 text-xs font-medium">
                  <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-500" />Available</span>
                  <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-rose-500" />Taken</span>
                  <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-indigo-600" />Selected</span>
                </div>
              </div>
              <div className="mt-4 rounded-lg bg-slate-100 py-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Stage / Front</div>
              <div className="mt-4 grid max-h-56 grid-cols-5 gap-2 overflow-y-auto p-1 sm:grid-cols-10" role="group" aria-label="Seats">
                {Array.from({ length: event.totalSeats }, (_, index) => {
                  const seatId = `S${index + 1}`;
                  const unavailable = occupiedSeats.has(seatId);
                  const selected = selectedSeats.includes(seatId);
                  return <button aria-label={`Seat ${index + 1}${unavailable ? ', taken' : selected ? ', selected' : ', available'}`} aria-pressed={selected} className={`h-9 rounded-md text-xs font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${unavailable ? 'cursor-not-allowed bg-rose-500' : selected ? 'bg-indigo-600' : 'bg-emerald-500 hover:bg-emerald-600'}`} disabled={unavailable} key={seatId} onClick={() => setSelectedSeats((current) => selected ? current.filter((seat) => seat !== seatId) : current.length < Number(tickets) ? [...current, seatId] : current)} type="button">{index + 1}</button>;
                })}
              </div>
              <p aria-live="polite" className="mt-3 text-sm font-medium text-slate-600">Selected: {selectedSeats.length ? selectedSeats.map((seat) => seat.slice(1)).join(', ') : 'None'} ({selectedSeats.length}/{tickets})</p>
            </section>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-slate-700">Full name
                <input autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" maxLength={100} name="fullName" onChange={updateCheckout} required value={checkout.fullName} />
              </label>
              <label className="text-sm font-semibold text-slate-700">Email address
                <input autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" maxLength={254} name="email" onChange={updateCheckout} required type="email" value={checkout.email} />
              </label>
              <label className="text-sm font-semibold text-slate-700">Phone number
                <input autoComplete="tel" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" maxLength={30} name="phoneNumber" onChange={updateCheckout} required type="tel" value={checkout.phoneNumber} />
              </label>
              <label className="text-sm font-semibold text-slate-700">Ticket type
                <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="ticketType" onChange={updateCheckout} value={checkout.ticketType}>
                  <option value="GENERAL">General · ₹{Number(event.ticketPrice).toFixed(2)}</option>
                  <option value="VIP">VIP · ₹{(Number(event.ticketPrice) * 1.75).toFixed(2)}</option>
                  <option value="PREMIUM">Premium · ₹{(Number(event.ticketPrice) * 2.5).toFixed(2)}</option>
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">Preferred seating
                <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="preferredSeating" onChange={updateCheckout} value={checkout.preferredSeating}>
                  <option value="">No preference</option><option>Front section</option><option>Middle section</option><option>Rear section</option><option>Accessible seating</option>
                </select>
              </label>
              {Number(tickets) > 1 && <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Participant names (one per ticket)
                <textarea className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" name="participantDetails" onChange={updateCheckout} required value={checkout.participantDetails} />
              </label>}
              {isConference && <>
                <label className="text-sm font-semibold text-slate-700">Organization
                  <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" name="organizationName" onChange={updateCheckout} required value={checkout.organizationName} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Designation
                  <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" name="designation" onChange={updateCheckout} required value={checkout.designation} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Session selection
                  <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="sessionSelection" onChange={updateCheckout} required value={checkout.sessionSelection}>
                    <option value="">Select a session</option><option>Keynote</option><option>Morning sessions</option><option>Afternoon sessions</option><option>Full day</option>
                  </select>
                </label>
              </>}
              {isWorkshop && <label className="text-sm font-semibold text-slate-700">Session selection
                <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="sessionSelection" onChange={updateCheckout} required value={checkout.sessionSelection}>
                  <option value="">Select a session</option><option>Morning</option><option>Afternoon</option><option>Full day</option>
                </select>
              </label>}
              {isExperience && <>
                <label className="text-sm font-semibold text-slate-700">Visit date
                  <input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2" max={new Date(event.startDateTime ?? event.date).toISOString().slice(0, 10)} min={new Date().toISOString().slice(0, 10)} name="visitDate" onChange={updateCheckout} required type="date" value={checkout.visitDate} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Time slot
                  <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="timeSlot" onChange={updateCheckout} required value={checkout.timeSlot}>
                    <option value="">Select a time</option><option>Morning</option><option>Afternoon</option><option>Evening</option>
                  </select>
                </label>
              </>}
              {isOnline && <label className="text-sm font-semibold text-slate-700">Participation mode
                <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="participationMode" onChange={updateCheckout} required value={checkout.participationMode}>
                  <option value="Online">Online</option>
                  {event.categoryDetails?.mode !== 'online' && <option value="Offline">Offline</option>}
                </select>
              </label>}
              {restrictedAge > 0 && <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input checked={ageConfirmed} onChange={(inputEvent) => setAgeConfirmed(inputEvent.target.checked)} required type="checkbox" />
                I confirm all attendees meet the {restrictedAge}+ age requirement.
              </label>}
              <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Payment method
                <select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2" name="paymentMethod" onChange={updateCheckout} value={checkout.paymentMethod}>
                  <option value="demo_card">Card (test payment)</option><option value="demo_upi">UPI (test payment)</option><option value="demo_netbanking">Net banking (test payment)</option>
                </select>
              </label>
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-sm text-slate-600">Test payment only — no real money will be charged.</p>
              <p aria-live="polite" className="mt-1 text-lg font-bold">Total: ₹{totalPrice.toFixed(2)}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button className="rounded-lg px-4 py-2 font-semibold text-slate-600" onClick={() => setShowConfirmation(false)} type="button">Go back</button>
              <button className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={isBooking || selectedSeats.length !== Number(tickets)} type="submit">{isBooking ? 'Processing…' : 'Pay and confirm booking'}</button>
            </div>
          </form>
        </div>
      )}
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
  bookingConfirmation,
  onBook,
  onSearch,
  canBook = true,
  pagination,
  onPageChange,
  heading = 'Upcoming events',
  sectionId,
  showFilters = true,
  attendee,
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
    <section aria-labelledby={`${sectionId ?? 'events'}-heading`} className="scroll-mt-24" id={sectionId}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Make a plan</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id={`${sectionId ?? 'events'}-heading`}>
            {heading}
          </h2>
        </div>
        <p className="text-sm text-slate-500">Find something worth looking forward to.</p>
      </div>

      {showFilters && <form className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={submitSearch}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">
            Search
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="q"
              onChange={updateCriteria}
              placeholder="Event, venue, or code"
              value={criteria.q}
            />
          </label>
          <label className="text-sm font-semibold text-slate-700">
            City
            <input
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              name="city"
              onChange={updateCriteria}
              value={criteria.city}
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
              <optgroup label="LIVE ENTERTAINMENT & NIGHTLIFE">
                <option value="CONCERT_MUSIC_FESTIVAL">Concerts & Music Festivals</option>
                <option value="COMEDY_STAGE_SHOW">Comedy & Stage Shows</option>
                <option value="NIGHTLIFE_CELEBRATION">Nightlife & Celebration</option>
              </optgroup>
              <optgroup label="FESTIVALS, CULTURE & SPORTS">
                <option value="CULTURAL_FESTIVAL">Cultural Festivals</option>
                <option value="SPORTS">Sports</option>
                <option value="EXPERIENCE_ATTRACTION">Experiences & Attractions</option>
              </optgroup>
              <optgroup label="WORKSHOPS, BUSINESS & ONLINE">
                <option value="WORKSHOP_CLASS">Workshops & Classes</option>
                <option value="CONFERENCE_SUMMIT">Conferences & Summits</option>
                <option value="ONLINE_HYBRID">Online & Hybrid</option>
              </optgroup>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold text-slate-700">
              From
              <input
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                name="fromDate"
                onChange={updateCriteria}
                type="date"
                value={criteria.fromDate}
              />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              To
              <input
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                name="toDate"
                onChange={updateCriteria}
                type="date"
                value={criteria.toDate}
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
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <label className="text-sm font-semibold text-slate-700">Sort by
            <select className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal" name="sort" onChange={updateCriteria} value={criteria.sort}>
              <option value="startDateTime">Date</option><option value="ticketPrice">Price</option><option value="name">Name</option>
            </select>
          </label>
          <label className="text-sm font-semibold text-slate-700">Availability
            <select className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2 font-normal" name="availableOnly" onChange={updateCriteria} value={criteria.availableOnly}>
              <option value="">Any</option><option value="true">Available only</option>
            </select>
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
      </form>}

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
      {bookingConfirmation?.bookingReference && (
        <section aria-label="Booking confirmation" className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5" role="status">
          <h3 className="text-lg font-bold text-emerald-900">Booking confirmed</h3>
          <p className="mt-1 text-sm text-emerald-800">Save this reference: <strong>{bookingConfirmation.bookingReference}</strong></p>
        </section>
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
              canBook={canBook}
              attendee={attendee}
            />
          ))}
        </div>
      )}
      {!isLoading && pagination?.pages > 1 && (
        <nav aria-label="Event pages" className="mt-8 flex items-center justify-center gap-4">
          <button
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            disabled={pagination.page <= 1}
            onClick={() => onPageChange(pagination.page - 1)}
            type="button"
          >Previous</button>
          <span aria-live="polite" className="text-sm text-slate-600">Page {pagination.page} of {pagination.pages} · {pagination.total} events</span>
          <button
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold disabled:opacity-40"
            disabled={pagination.page >= pagination.pages}
            onClick={() => onPageChange(pagination.page + 1)}
            type="button"
          >Next</button>
        </nav>
      )}
    </section>
  );
}
