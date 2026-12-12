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
  Search,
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
    <div className="min-h-screen bg-[#f7f7fb] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 shadow-sm shadow-slate-900/[0.02] backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-[92rem] items-center justify-between gap-4 px-3 py-3 sm:px-6 lg:px-8">
          <a className="flex shrink-0 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" href="/" aria-label="Gather home">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-lg font-black text-white shadow-sm shadow-indigo-200">G</span>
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
          <nav aria-label="Mobile dashboard navigation" className="mx-auto flex max-w-[92rem] gap-2 overflow-x-auto px-3 pb-3 sm:px-6 xl:hidden">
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
        <div className="mx-auto grid w-full max-w-[92rem] grid-cols-1 items-start gap-6 px-3 pb-16 pt-6 sm:px-6 lg:px-8 xl:grid-cols-[16rem_minmax(0,1fr)]">
          <aside className="sticky top-20 hidden h-[calc(100vh-6rem)] w-64 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-sm xl:flex">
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

          <main className="min-w-0 flex-1">
          <section id="dashboard" hidden={activeSection !== 'dashboard'} className="relative flex min-h-[300px] items-center overflow-hidden rounded-[2rem] bg-slate-950 px-6 py-10 text-white shadow-2xl shadow-indigo-950/10 sm:min-h-[360px] sm:px-10 sm:py-14 lg:px-12">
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
            <div hidden={!['manage', 'upcoming'].includes(activeSection)}>
              <AdminEventPanel
                onMutation={() => setDataRevision((revision) => revision + 1)}
                onUnauthorized={handleExpiredSession}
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
          <section id="profile" hidden={activeSection !== 'profile'} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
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
