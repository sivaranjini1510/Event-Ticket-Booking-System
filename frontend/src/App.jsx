import { useCallback, useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import AdminEventPanel from './components/AdminEventPanel.jsx';
import EventDiscovery, { categoryImages } from './components/EventDiscovery.jsx';
import MyBookings from './components/MyBookings.jsx';
import { apiRequest } from './api.js';
import {
  CalendarDays,
  Lightbulb,
  LayoutDashboard,
  Mic2,
  Search,
  ShieldCheck,
  Settings,
  Ticket,
  Trophy,
  UserRound,
} from 'lucide-react';

const sessionStorageKey = 'event-booking-session';

function readSession() {
  const storedSession = window.localStorage.getItem(sessionStorageKey);
  return storedSession ? JSON.parse(storedSession) : null;
}

function buildEventPath(filters) {
  const parameters = new URLSearchParams(filters);
  const query = parameters.toString();
  return query ? `/api/events/search?${query}` : '/api/events';
}

function DashboardEventCard({ event, onExplore }) {
  const categoryImage = categoryImages[event.category];
  const [usingFallback, setUsingFallback] = useState(!event.imageUrl);
  const [imageUnavailable, setImageUnavailable] = useState(false);
  const imageUrl = usingFallback ? categoryImage : event.imageUrl;

  function handleImageError() {
    if (!usingFallback && categoryImage && categoryImage !== event.imageUrl) {
      setUsingFallback(true);
    } else {
      setImageUnavailable(true);
    }
  }

  return (
    <article className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      {imageUrl && !imageUnavailable ? (
        <img alt={`${event.name} event`} className="h-36 w-full bg-slate-100 object-cover" loading="lazy" onError={handleImageError} src={imageUrl} />
      ) : (
        <div aria-hidden="true" className="grid h-28 place-items-center bg-gradient-to-br from-indigo-100 via-violet-100 to-sky-100"><span className="grid h-12 w-12 place-items-center rounded-xl bg-white/80 text-lg font-black text-indigo-700">{event.name?.trim()?.[0]?.toUpperCase() ?? 'E'}</span></div>
      )}
      <div className="p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-600">{event.category?.replaceAll('_', ' ').toLowerCase() ?? 'Featured event'}</p>
        <h3 className="mt-1 line-clamp-1 font-bold text-slate-900">{event.name}</h3>
        <p className="mt-1 line-clamp-1 text-sm text-slate-500">{event.venue} · {event.city}</p>
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <span className="text-sm font-bold text-slate-900">₹{Number(event.ticketPrice).toLocaleString('en-IN')} <span className="font-normal text-slate-500">/ ticket</span></span>
          <button aria-label={`Browse tickets for ${event.name}`} className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100" onClick={onExplore} type="button">Explore</button>
        </div>
      </div>
    </article>
  );
}

export default function App() {
  const [session, setSession] = useState(readSession);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventPagination, setEventPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [eventError, setEventError] = useState('');
  const [eventsLoading, setEventsLoading] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [bookings, setBookings] = useState([]);
  const [adminStats, setAdminStats] = useState(null);
  const [bookingsError, setBookingsError] = useState('');
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingActionError, setBookingActionError] = useState('');
  const [bookingNotice, setBookingNotice] = useState('');
  const [bookingConfirmation, setBookingConfirmation] = useState(null);
  const [bookingEventId, setBookingEventId] = useState(null);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const [dataRevision, setDataRevision] = useState(0);
  const [activeSection, setActiveSection] = useState('dashboard');

  const handleExpiredSession = useCallback(() => {
    window.localStorage.removeItem(sessionStorageKey);
    setSession(null);
    setActiveSection('dashboard');
    setAuthError('Your session has expired. Please sign in again.');
  }, []);

  useEffect(() => {
    if (!session?.token || session.user.role === 'ADMIN') {
      setEvents([]);
      setEventsLoading(false);
      setEventError('');
      return undefined;
    }

    const controller = new AbortController();
    setEventsLoading(true);
    setEventError('');

    apiRequest(buildEventPath(appliedFilters), {
      token: session.token,
      signal: controller.signal,
    })
      .then((result) => {
        const resultEvents = Array.isArray(result) ? result : result?.events;
        if (!Array.isArray(resultEvents)) {
          throw new Error('The server returned an invalid event list');
        }
        setEvents(resultEvents);
        setEventPagination(Array.isArray(result)
          ? { page: 1, pages: 1, total: result.length }
          : { page: result.page, pages: result.pages, total: result.total });
      })
      .catch((error) => {
        if (error.name === 'AbortError') {
          return;
        }
        if (error.status === 401) {
          handleExpiredSession();
          return;
        }
        setEventError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setEventsLoading(false);
        }
      });

    return () => controller.abort();
  }, [session, appliedFilters, dataRevision, handleExpiredSession]);

  useEffect(() => {
    if (!session?.token || session.user.role !== 'USER') {
      setBookings([]);
      setBookingsLoading(false);
      setBookingsError('');
      return undefined;
    }

    const controller = new AbortController();
    setBookingsLoading(true);
    setBookingsError('');

    apiRequest('/api/bookings/me', {
      token: session.token,
      signal: controller.signal,
    })
      .then((result) => {
        if (!Array.isArray(result)) {
          throw new Error('The server returned an invalid booking list');
        }
        setBookings(result);
      })
      .catch((error) => {
        if (error.name === 'AbortError') {
          return;
        }
        if (error.status === 401) {
          handleExpiredSession();
          return;
        }
        setBookingsError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setBookingsLoading(false);
        }
      });

    return () => controller.abort();
  }, [session, dataRevision, handleExpiredSession]);

  async function handleAuthentication({ mode, name, email, password, confirmPassword }) {
    if (mode === 'register' && confirmPassword && password !== confirmPassword) {
      setAuthError('Passwords do not match');
      return;
    }
    setAuthLoading(true);
    setAuthError('');

    try {
      const result = await apiRequest(
        mode === 'register' ? '/api/auth/register' : '/api/auth/login',
        {
          method: 'POST',
          body: mode === 'register'
            ? { name, email, password }
            : { email, password },
        },
      );

      if (!result?.token || !result.user) {
        throw new Error('The server returned an invalid authentication response');
      }
      const nextSession = { token: result.token, user: result.user };
      window.localStorage.setItem(sessionStorageKey, JSON.stringify(nextSession));
      setSession(nextSession);
      setActiveSection('dashboard');
      setAppliedFilters({});
      setBookingNotice('');
      setBookingActionError('');
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleBook(eventId, checkout) {
    if (session?.user.role !== 'USER') {
      return;
    }
    setBookingEventId(eventId);
    setBookingActionError('');
    setBookingNotice('');

    try {
      const result = await apiRequest(`/api/events/${eventId}/book`, {
        method: 'POST',
        token: session.token,
        body: checkout,
      });
      if (!result?._id || result.status !== 'confirmed') {
        throw new Error('The server returned an invalid booking confirmation');
      }
      setBookingNotice('Booking confirmed.');
      setBookingConfirmation(result);
      setDataRevision((revision) => revision + 1);
      if (checkout.movieBooking) setActiveSection('bookings');
      return true;
    } catch (error) {
      if (error.status === 401) {
        handleExpiredSession();
        return;
      }
      setBookingActionError(error.message);
      return false;
    } finally {
      setBookingEventId(null);
    }
  }

  async function handleCancelBooking(bookingId) {
    if (session?.user.role !== 'USER') {
      return;
    }
    setCancellingBookingId(bookingId);
    setBookingActionError('');
    setBookingNotice('');

    try {
      const result = await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
        token: session.token,
      });
      if (result?._id !== bookingId || result.status !== 'cancelled') {
        throw new Error('The server returned an invalid cancellation confirmation');
      }
      setBookingNotice('Booking cancelled.');
      setBookingConfirmation(null);
      setDataRevision((revision) => revision + 1);
    } catch (error) {
      if (error.status === 401) {
        handleExpiredSession();
        return;
      }
      setBookingActionError(error.message);
    } finally {
      setCancellingBookingId(null);
    }
  }

  function signOut() {
    window.localStorage.removeItem(sessionStorageKey);
    setSession(null);
    setActiveSection('dashboard');
    setAuthError('');
    setEventError('');
    setBookingActionError('');
    setBookingNotice('');
    setBookingConfirmation(null);
    setAppliedFilters({});
  }

  function navigateTo(sectionId) {
    setActiveSection(sectionId);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }

  return (
    <div className="gatherly-page-background flex min-h-screen flex-col text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 shadow-sm shadow-slate-900/[0.02] backdrop-blur-xl">
        <div className="flex min-h-16 w-full items-center justify-between gap-4 px-3 py-3 sm:px-6 lg:px-8">
          <a className="flex shrink-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href="/" aria-label="Gatherly home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-black text-white shadow-sm shadow-indigo-200">G</span>
            <span className="text-lg font-extrabold tracking-tight sm:text-xl">Gather<span className="text-indigo-600">ly</span></span>
          </a>
          {session ? (
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700" aria-hidden="true">
                {session.user.name?.trim()?.[0]?.toUpperCase() ?? 'U'}
              </span>
              <div className="hidden min-w-0 sm:block">
                <p className="max-w-40 truncate text-sm font-semibold text-slate-800">{session.user.name}</p>
                <p className="text-xs font-medium capitalize text-slate-500">{session.user.role.toLowerCase()}</p>
              </div>
              <button
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 sm:px-4"
                onClick={signOut}
                type="button"
              >
                Sign out
              </button>
            </div>
          ) : (
            <span className="hidden text-sm font-medium text-slate-500 sm:inline">
              Find your next favorite thing
            </span>
          )}
        </div>
        {session && (
          <nav aria-label="Mobile dashboard navigation" className="flex w-full gap-2 overflow-x-auto px-3 pb-3 sm:px-6 xl:hidden">
            {[
              ['dashboard', 'Dashboard'],
              ...(session.user.role === 'USER'
                ? [['search', 'Search Events']]
                : [['upcoming', 'Upcoming Events']]),
              ...(session.user.role === 'USER'
                ? [['bookings', 'My Bookings']]
                : [['manage', 'Create Events']]),
              ['profile', 'Profile'],
            ].map(([id, label]) => (
              <button
                key={id}
                aria-current={activeSection === id ? 'page' : undefined}
                className={`whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 ${
                  activeSection === id ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-200' : 'bg-slate-50 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
                }`}
                onClick={() => navigateTo(id)}
                type="button"
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {session ? (
        <div className="grid w-full max-w-none flex-1 grid-cols-1 items-start gap-6 px-3 pb-16 pt-6 sm:px-6 lg:px-8 xl:grid-cols-[16rem_minmax(0,1fr)] xl:gap-6 xl:pl-0 xl:pt-0">
          <aside className="fixed bottom-0 left-0 top-16 z-30 hidden w-64 flex-col border-y-0 border-l-0 border-r border-indigo-100 bg-gradient-to-b from-indigo-50 via-white to-violet-50 p-4 shadow-[4px_0_24px_-20px_rgba(79,70,229,0.35)] xl:flex">
            <nav aria-label="Dashboard navigation" className="space-y-1">
              {[
                ['dashboard', 'Dashboard', LayoutDashboard],
                ...(session.user.role === 'USER'
                  ? [['search', 'Search Events', Search], ['bookings', 'My Bookings', Ticket]]
                  : [['upcoming', 'Upcoming Events', CalendarDays], ['manage', 'Create Events', Settings]]),
                ['profile', 'Profile', UserRound],
              ].map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-current={activeSection === id ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100 ${
                    activeSection === id
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                  onClick={() => navigateTo(id)}
                  type="button"
                >
                  <Icon aria-hidden="true" size={18} />
                  {label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="min-w-0 flex-1 xl:col-start-2 xl:pt-4">


          <section id="dashboard" hidden={activeSection !== 'dashboard'} aria-label="Dashboard" className="space-y-6">
            {session.user.role === 'ADMIN' ? (
              <>
                <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-7 text-white shadow-xl sm:p-10">
                  <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
                  <div className="relative max-w-2xl">
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-200">Organizer overview</p>
                    <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-5xl" id="dashboard-title">Your events, at a glance.</h1>
                    <p className="mt-3 max-w-xl text-sm leading-6 text-indigo-100 sm:text-base">Welcome back, {session.user.name}. Track sales, keep an eye on upcoming events, and manage your listings.</p>
                    <button className="mt-6 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-900 shadow-sm transition hover:bg-indigo-50" onClick={() => navigateTo('manage')} type="button">Create an event</button>
                  </div>
                </div>
                <dl aria-label="Organizer performance" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    ['Total events', adminStats?.totalEvents, 'All published events'],
                    ['Tickets sold', adminStats?.ticketsSold, 'Confirmed bookings'],
                    ['Revenue', adminStats ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(adminStats.revenue) : null, 'From confirmed bookings'],
                    ['Upcoming', adminStats?.upcomingEvents, 'Events still to come'],
                  ].map(([label, value, detail], index) => (
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}>
                      <div className="flex items-center justify-between"><dt className="text-sm font-semibold text-slate-500">{label}</dt><span className={`h-2.5 w-2.5 rounded-full ${['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-sky-500'][index]}`} /></div>
                      <dd className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950">{value ?? '—'}</dd>
                      <p className="mt-1 text-xs text-slate-500">{detail}</p>
                    </div>
                  ))}
                </dl>
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 sm:flex-row sm:items-center">
                  <div><p className="font-bold text-slate-900">Keep your event lineup fresh</p><p className="mt-1 text-sm text-slate-600">Update event details or check your upcoming listings.</p></div>
                  <button className="shrink-0 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-100" onClick={() => navigateTo('upcoming')} type="button">View upcoming events</button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col justify-between gap-3 px-1 sm:flex-row sm:items-end">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">My Gatherly</p>
                    <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950" id="dashboard-title">Welcome back, {session.user.name.trim().split(/\s+/)[0]}.</h1>
                    <p className="mt-1 text-sm text-slate-500">Your tickets and upcoming plans, all in one place.</p>
                  </div>
                  <button className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" onClick={() => navigateTo('search')} type="button">Explore events</button>
                </div>
                {(() => {
                  const confirmed = bookings.filter((booking) => booking.status === 'confirmed');
                  const upcoming = confirmed.filter((booking) => new Date(booking.eventSnapshot?.date ?? booking.event?.date).getTime() > Date.now()).sort((a, b) => new Date(a.eventSnapshot?.date ?? a.event?.date) - new Date(b.eventSnapshot?.date ?? b.event?.date));
                  const next = upcoming[0];
                  return <>
                    <dl aria-label="Your booking summary" className="grid gap-4 sm:grid-cols-3">
                      {[
                        ['Upcoming plans', upcoming.length, 'Events on your calendar'],
                        ['Tickets booked', confirmed.reduce((sum, booking) => sum + booking.tickets, 0), 'Across confirmed bookings'],
                        ['Events to explore', eventPagination.total, 'Currently listed'],
                      ].map(([label, value, detail], index) => <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}><span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-black ${['bg-indigo-50 text-indigo-700', 'bg-emerald-50 text-emerald-700', 'bg-amber-50 text-amber-700'][index]}`}>{String(index + 1).padStart(2, '0')}</span><div><dt className="text-sm font-semibold text-slate-500">{label}</dt><dd className="mt-1 text-2xl font-extrabold text-slate-950">{bookingsLoading && index < 2 ? '—' : value}</dd><p className="mt-1 text-xs text-slate-500">{detail}</p></div></div>)}
                    </dl>
                    <section aria-labelledby="discover-events-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Handpicked for you</p><h2 className="mt-1 text-xl font-bold tracking-tight text-slate-950" id="discover-events-heading">Find your next great plan</h2><p className="mt-1 text-sm text-slate-500">A few events to get you started.</p></div>
                        <button className="rounded-lg px-3 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50" onClick={() => navigateTo('search')} type="button">Browse all events <span aria-hidden="true">→</span></button>
                      </div>
                      {eventsLoading ? <p className="mt-5 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Finding events for you…</p> : eventError ? <p className="mt-5 rounded-xl bg-amber-50 p-5 text-sm text-amber-800">Events are temporarily unavailable. Try browsing again in a moment.</p> : events.length === 0 ? <div className="mt-5 rounded-xl bg-slate-50 p-5"><p className="font-semibold text-slate-800">No events to show just yet.</p><p className="mt-1 text-sm text-slate-500">Check back soon or explore the event search.</p></div> : <div className="mt-5 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                        {events.slice(0, 3).map((event) => <DashboardEventCard event={event} key={event._id} onExplore={() => navigateTo('search')} />)}
                      </div>}
                    </section>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                      <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Coming up</p><h2 className="mt-1 text-lg font-bold text-slate-900">Your next event</h2></div><CalendarDays aria-hidden="true" className="text-indigo-500" size={22} /></div>
                      {bookingsLoading ? <p className="mt-4 text-sm text-slate-500">Loading your plans…</p> : next ? <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center"><div><p className="font-bold text-slate-900">{next.eventSnapshot?.name ?? next.event?.name ?? 'Event'}</p><p className="mt-1 text-sm text-slate-500">{new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(next.eventSnapshot?.date ?? next.event?.date))} · {next.eventSnapshot?.venue ?? next.event?.venue}</p></div><button className="self-start rounded-lg px-3 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 sm:self-auto" onClick={() => navigateTo('bookings')} type="button">Open ticket</button></div> : <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No upcoming bookings yet. Find an event you’ll love and make a plan.</p>}
                    </div>
                  </>;
                })()}
              </>
            )}
          </section>

          {session.user.role === 'ADMIN' && (
            <div hidden={!['manage', 'upcoming'].includes(activeSection)}>
              <AdminEventPanel
                onMutation={() => setDataRevision((revision) => revision + 1)}
                onUnauthorized={handleExpiredSession}
                onStatsLoaded={setAdminStats}
                refreshKey={dataRevision}
                token={session.token}
                view={activeSection === 'upcoming' ? 'upcoming' : 'manage'}
              />
            </div>
          )}

          {session.user.role === 'USER' && (
            <>
              <div hidden={activeSection !== 'search'}>
                <EventDiscovery
                bookingEventId={bookingEventId}
                bookingError={bookingActionError}
                bookingNotice={bookingNotice}
                bookingConfirmation={bookingConfirmation}
                error={eventError}
                events={events}
                isLoading={eventsLoading}
                onBook={handleBook}
                onSearch={setAppliedFilters}
                pagination={eventPagination}
                onPageChange={(page) => setAppliedFilters((filters) => ({ ...filters, page }))}
                canBook
                heading="Search Events"
                sectionId="search"
                attendee={session.user}
                token={session.token}
                />
              </div>
            </>
          )}
          {session.user.role === 'USER' && (
            <div hidden={activeSection !== 'bookings'}>
              <MyBookings
                bookings={bookings}
                error={bookingsError}
                isCancelling={cancellingBookingId}
                isLoading={bookingsLoading}
                onCancel={handleCancelBooking}
              />
            </div>
          )}
          <section id="profile" hidden={activeSection !== 'profile'} aria-labelledby="profile-heading" className="space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Account</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-950" id="profile-heading">Your profile</h1>
              <p className="mt-2 text-sm text-slate-500">Your identity and account information.</p>
            </div>
            <div className="relative overflow-hidden rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50 to-violet-50 p-6 shadow-sm sm:p-8">
              <div className="pointer-events-none absolute -right-8 -top-20 h-64 w-64 rounded-full border-[30px] border-indigo-100/60" />
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-indigo-600 text-3xl font-extrabold text-white shadow-lg shadow-indigo-200">{session.user.name?.trim()?.[0]?.toUpperCase() ?? 'U'}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-600">Gatherly member</p>
                  <h2 className="mt-1 break-words text-2xl font-extrabold tracking-tight text-slate-950">Account overview</h2>
                </div>
                <span className="ml-auto inline-flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 sm:self-center"><span className="h-2 w-2 rounded-full bg-emerald-500" />{session.user.role === 'ADMIN' ? 'Event organizer' : 'Attendee account'}</span>
              </div>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-950">Personal details</h2>
                <p className="mt-1 text-sm text-slate-500">The basic information connected to your account.</p>
                <dl className="mt-5 divide-y divide-slate-100">
                  <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"><dt className="text-sm text-slate-500">Full name</dt><dd className="break-words text-sm font-semibold text-slate-900">{session.user.name}</dd></div>
                  <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-center sm:justify-between"><dt className="text-sm text-slate-500">Email address</dt><dd className="break-all text-sm font-semibold text-slate-900">{session.user.email}</dd></div>
                </dl>
              </section>
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-950">Account details</h2>
                <p className="mt-1 text-sm text-slate-500">Your Gatherly membership information.</p>
                <dl className="mt-5 divide-y divide-slate-100">
                  <div className="flex items-center justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Account type</dt><dd className="text-right text-sm font-semibold capitalize text-slate-900">{session.user.role === 'ADMIN' ? 'Event organizer' : 'Attendee'}</dd></div>
                  <div className="flex items-center justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Member since</dt><dd className="text-right text-sm font-semibold text-slate-900">{session.user.createdAt && !Number.isNaN(new Date(session.user.createdAt).getTime()) ? new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(session.user.createdAt)) : 'Account date unavailable'}</dd></div>
                  <div className="flex items-center justify-between gap-4 py-4"><dt className="text-sm text-slate-500">Account ID</dt><dd className="max-w-[65%] break-all text-right font-mono text-xs font-semibold text-slate-700">{session.user.id}</dd></div>
                </dl>
              </section>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white text-sky-700"><ShieldCheck aria-hidden="true" size={18} /></span>
              <div><h2 className="text-sm font-bold text-slate-900">Your account stays private</h2><p className="mt-1 text-sm leading-6 text-slate-600">Your sign-in details are protected. Booking contact information is only used to manage your event tickets.</p></div>
            </div>
          </section>
          </main>
        </div>
      ) : (
        <main className="mx-auto grid w-full max-w-[75rem] flex-1 items-center gap-8 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-2 lg:gap-16 lg:py-8">
          <section className="auth-enter py-1 sm:py-3 lg:py-0">
            <p className="inline-flex items-center rounded-full border border-indigo-100 bg-white/80 px-3 py-2 text-xs font-bold uppercase tracking-[0.18em] text-indigo-700 shadow-sm">Live a little louder</p>
            <h1 className="mt-5 max-w-xl text-5xl font-extrabold leading-[1.02] tracking-[-0.045em] text-slate-950 sm:text-6xl">
              There is <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">more to do</span> than scroll.
            </h1>
            <p className="mt-5 max-w-[30rem] text-base leading-7 text-slate-600 sm:text-lg sm:leading-[1.65]">
              Find the rooms, stages, and shared moments that turn an ordinary week into a story.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-sm font-semibold text-slate-700 sm:mt-8">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3 py-2 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"><Mic2 aria-hidden="true" className="text-indigo-600" size={16} />Live music</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3 py-2 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"><Lightbulb aria-hidden="true" className="text-indigo-600" size={16} />Ideas &amp; talks</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/85 px-3 py-2 shadow-sm transition duration-150 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"><Trophy aria-hidden="true" className="text-indigo-600" size={16} />Game day</span>
            </div>
            <div className="mt-6 flex items-center gap-3 border-t border-slate-200/80 pt-4 sm:mt-8 sm:pt-6">
              <div aria-hidden="true" className="flex -space-x-2.5">
                {['bg-indigo-600', 'bg-violet-500', 'bg-fuchsia-500', 'bg-slate-700'].map((color, index) => <span className={`grid h-9 w-9 place-items-center rounded-full border-2 border-[#f7f7fb] ${color} text-[10px] font-bold text-white`} key={color}>{['G', 'M', 'A', 'S'][index]}</span>)}
              </div>
              <p className="text-sm leading-5 text-slate-600">Find your people and discover<br className="hidden sm:block" /> something worth looking forward to.</p>
            </div>
          </section>

          <AuthPanel
            error={authError}
            isLoading={authLoading}
            onModeChange={() => setAuthError('')}
            onSubmit={handleAuthentication}
          />
        </main>
      )}

      <footer className="mt-auto border-t border-slate-200/80 bg-white/65 px-5 py-4 text-center text-sm text-slate-500 backdrop-blur">
        Find your people. Find your next event.
      </footer>
    </div>
  );
}
