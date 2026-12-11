import { useCallback, useEffect, useState } from 'react';
import AuthPanel from './components/AuthPanel.jsx';
import AdminEventPanel from './components/AdminEventPanel.jsx';
import EventDiscovery from './components/EventDiscovery.jsx';
import MyBookings from './components/MyBookings.jsx';
import { apiRequest } from './api.js';

const sessionStorageKey = 'event-booking-session';

function readSession() {
  const storedSession = window.sessionStorage.getItem(sessionStorageKey);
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
  const [eventError, setEventError] = useState('');
  const [eventsLoading, setEventsLoading] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState({});
  const [bookings, setBookings] = useState([]);
  const [bookingsError, setBookingsError] = useState('');
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingActionError, setBookingActionError] = useState('');
  const [bookingNotice, setBookingNotice] = useState('');
  const [bookingEventId, setBookingEventId] = useState(null);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const [dataRevision, setDataRevision] = useState(0);

  const handleExpiredSession = useCallback(() => {
    window.sessionStorage.removeItem(sessionStorageKey);
    setSession(null);
    setAuthError('Your session has expired. Please sign in again.');
  }, []);

  useEffect(() => {
    if (!session?.token) {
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
        if (!Array.isArray(result)) {
          throw new Error('The server returned an invalid event list');
        }
        setEvents(result);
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
    if (!session?.token) {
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

  async function handleAuthentication({ mode, name, email, password }) {
    setAuthLoading(true);
    setAuthError('');

    try {
      const result = await apiRequest(
        mode === 'register' ? '/api/auth/register' : '/api/auth/login',
        {
          method: 'POST',
          body: mode === 'register' ? { name, email, password } : { email, password },
        },
      );

      if (!result?.token || !result.user) {
        throw new Error('The server returned an invalid authentication response');
      }

      const nextSession = { token: result.token, user: result.user };
      window.sessionStorage.setItem(sessionStorageKey, JSON.stringify(nextSession));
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

  async function handleBook(eventId, tickets) {
    setBookingEventId(eventId);
    setBookingActionError('');
    setBookingNotice('');

    try {
      const result = await apiRequest(`/api/events/${eventId}/book`, {
        method: 'POST',
        token: session.token,
        body: { tickets },
      });
      if (!result?._id || result.status !== 'confirmed') {
        throw new Error('The server returned an invalid booking confirmation');
      }
      setBookingNotice('Booking confirmed.');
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
    window.sessionStorage.removeItem(sessionStorageKey);
    setSession(null);
    setAuthError('');
    setEventError('');
    setBookingActionError('');
    setBookingNotice('');
    setAppliedFilters({});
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
      </header>

      {session ? (
        <main className="mx-auto max-w-7xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
          <section className="relative overflow-hidden rounded-[2rem] bg-slate-950 px-7 py-12 text-white shadow-2xl shadow-indigo-950/10 sm:px-12 sm:py-16">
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

          {session.user.role === 'admin' && (
            <AdminEventPanel
              events={events}
              isLoading={eventsLoading}
              onMutation={() => setDataRevision((revision) => revision + 1)}
              onUnauthorized={handleExpiredSession}
              token={session.token}
            />
          )}

          <EventDiscovery
            bookingEventId={bookingEventId}
            bookingError={bookingActionError}
            bookingNotice={bookingNotice}
            error={eventError}
            events={events}
            isLoading={eventsLoading}
            onBook={handleBook}
            onSearch={setAppliedFilters}
          />
          <MyBookings
            bookings={bookings}
            error={bookingsError}
            isCancelling={cancellingBookingId}
            isLoading={bookingsLoading}
            onCancel={handleCancelBooking}
          />
        </main>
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
