import { useCallback, useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import AdminEventPanel from './components/AdminEventPanel.jsx';
import EventDiscovery from './components/EventDiscovery.jsx';
import MyBookings from './components/MyBookings.jsx';
import { apiRequest } from './api.js';
import {
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Settings,
  Ticket,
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

export default function App() {
  const [session, setSession] = useState(readSession);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [events, setEvents] = useState([]);
  const [bookEvents, setBookEvents] = useState([]);
  const [bookEventsLoading, setBookEventsLoading] = useState(false);
  const [bookEventsError, setBookEventsError] = useState('');
  const [eventPagination, setEventPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [eventError, setEventError] = useState('');
  const [eventsLoading, setEventsLoading] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [bookings, setBookings] = useState([]);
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
      setBookEvents([]);
      setBookEventsLoading(false);
      setBookEventsError('');
      return undefined;
    }

    const controller = new AbortController();
    setBookEventsLoading(true);
    setBookEventsError('');
    apiRequest('/api/events', { token: session.token, signal: controller.signal })
      .then((result) => {
        const resultEvents = Array.isArray(result) ? result : result?.events;
        if (!Array.isArray(resultEvents)) throw new Error('The server returned an invalid event list');
        setBookEvents(resultEvents);
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) handleExpiredSession();
        else setBookEventsError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBookEventsLoading(false);
      });

    return () => controller.abort();
  }, [session, dataRevision, handleExpiredSession]);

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
    } catch (error) {
      if (error.status === 401) {
        handleExpiredSession();
        return;
      }
      setBookingActionError(error.message);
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
    setAuthError('');
    setEventError('');
    setBookingActionError('');
    setBookingNotice('');
    setBookingConfirmation(null);
    setAppliedFilters({});
  }

  function navigateTo(sectionId) {
    setActiveSection(sectionId);
    const target = document.getElementById(sectionId);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  return (
    <div className="min-h-screen bg-[#f7f7fb] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a className="flex items-center gap-3" href="/" aria-label="Gather home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-lg font-black text-white">G</span>
            <span className="text-xl font-extrabold tracking-tight">Gather<span className="text-indigo-600">ly</span></span>
          </a>
          {session ? (
            <div className="flex items-center gap-3">
              <span className="hidden text-sm font-medium text-slate-600 sm:inline">
                {session.user.name}
              </span>
              <button
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-indigo-700"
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
          <nav aria-label="Mobile dashboard navigation" className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 pb-3 lg:hidden">
            {[
              ['dashboard', 'Dashboard'],
              ...(session.user.role === 'USER'
                ? [['search', 'Search Events'], ['book', 'Book Events']]
                : [['upcoming', 'Upcoming Events']]),
              ...(session.user.role === 'USER'
                ? [['bookings', 'My Bookings']]
                : [['manage', 'Create Events']]),
              ['profile', 'Profile'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={`whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold ${
                  activeSection === id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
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
        <div className="mx-auto flex max-w-[92rem] gap-6 px-3 pb-16 pt-5 sm:px-6 lg:px-8">
          <aside className="sticky top-5 hidden h-[calc(100vh-2.5rem)] w-64 shrink-0 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-sm lg:flex">
            <nav aria-label="Dashboard navigation" className="mt-4 space-y-1">
              {[
                ['dashboard', 'Dashboard', LayoutDashboard],
                ...(session.user.role === 'USER'
                  ? [['search', 'Search Events', CalendarDays], ['book', 'Book Events', Ticket], ['bookings', 'My Bookings', Ticket]]
                  : [['upcoming', 'Upcoming Events', CalendarDays], ['manage', 'Create Events', Settings]]),
                ['profile', 'Profile', UserRound],
              ].map(([id, label, Icon]) => (
                <button
                  key={id}
                  aria-current={activeSection === id ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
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
            <button
              aria-label="Logout"
              className="mt-auto flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
              onClick={signOut}
              type="button"
            >
              <LogOut aria-hidden="true" size={18} />
              Logout
            </button>
          </aside>

          <main className="min-w-0 flex-1 px-2 sm:px-4 lg:px-0">
          <section id="dashboard" className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-7 py-12 text-white shadow-2xl shadow-indigo-950/10 sm:px-12 sm:py-16">
            <div className="pointer-events-none absolute -right-20 -top-32 h-96 w-96 rounded-full bg-indigo-500/30 blur-3xl" />
            <div className="pointer-events-none absolute bottom-[-8rem] right-1/3 h-72 w-72 rounded-full bg-rose-500/20 blur-3xl" />
            <div className="relative max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-indigo-300">Good things are happening</p>
              <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">
                Make room for <span className="text-indigo-300">good times.</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Discover concerts, conferences, sports, and more—your next memorable night starts here.
              </p>
            </div>
          </section>

          {session.user.role === 'ADMIN' && (
            <div id="manage" className="scroll-mt-6">
              <AdminEventPanel
                onMutation={() => setDataRevision((revision) => revision + 1)}
                onUnauthorized={handleExpiredSession}
                refreshKey={dataRevision}
                token={session.token}
              />
            </div>
          )}

          {session.user.role === 'USER' && (
            <>
              <EventDiscovery
                bookingEventId={null}
                bookingError=""
                bookingNotice=""
                bookingConfirmation={null}
                error={eventError}
                events={events}
                isLoading={eventsLoading}
                onBook={handleBook}
                onSearch={setAppliedFilters}
                pagination={eventPagination}
                onPageChange={(page) => setAppliedFilters((filters) => ({ ...filters, page }))}
                canBook={false}
                heading="Search Events"
                sectionId="search"
              />
              <EventDiscovery
                bookingEventId={bookingEventId}
                bookingError={bookingActionError}
                bookingNotice={bookingNotice}
                bookingConfirmation={bookingConfirmation}
                error={bookEventsError}
                events={bookEvents}
                isLoading={bookEventsLoading}
                onBook={handleBook}
                onSearch={() => {}}
                canBook
                heading="Book Events"
                sectionId="book"
                showFilters={false}
                attendee={session.user}
              />
            </>
          )}
          {session.user.role === 'USER' && (
            <div id="bookings" className="scroll-mt-6">
              <MyBookings
                bookings={bookings}
                error={bookingsError}
                isCancelling={cancellingBookingId}
                isLoading={bookingsLoading}
                onCancel={handleCancelBooking}
              />
            </div>
          )}
          <section id="profile" className="mt-16 scroll-mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Account</p>
            <h2 className="mt-2 text-2xl font-bold">Profile</h2>
            <dl className="mt-5 grid gap-4 sm:grid-cols-3">
              <div><dt className="text-sm text-slate-500">Name</dt><dd className="mt-1 font-semibold">{session.user.name}</dd></div>
              <div><dt className="text-sm text-slate-500">Email</dt><dd className="mt-1 font-semibold">{session.user.email}</dd></div>
              <div><dt className="text-sm text-slate-500">Role</dt><dd className="mt-1 font-semibold capitalize">{session.user.role}</dd></div>
            </dl>
          </section>
          </main>
        </div>
      ) : (
        <main className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="py-4 sm:py-10">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-indigo-600">Live a little louder</p>
            <h1 className="mt-5 max-w-2xl text-5xl font-extrabold leading-[1.05] tracking-tight text-slate-950 sm:text-7xl">
              There is more to do than scroll.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Find the rooms, stages, and shared moments that turn an ordinary week into a story.
            </p>
            <div className="mt-9 flex flex-wrap gap-3 text-sm font-semibold text-slate-600">
              <span className="rounded-full border border-slate-200 bg-white px-4 py-2">Live music</span>
              <span className="rounded-full border border-slate-200 bg-white px-4 py-2">Ideas &amp; talks</span>
              <span className="rounded-full border border-slate-200 bg-white px-4 py-2">Game day</span>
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

      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-sm text-slate-500">
        Find your people. Find your next event.
      </footer>
    </div>
  );
}
