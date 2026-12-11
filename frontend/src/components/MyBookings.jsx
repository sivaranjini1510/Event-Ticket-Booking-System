function formatBookingDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

export default function MyBookings({ bookings, isLoading, error, isCancelling, onCancel }) {
  return (
    <section aria-labelledby="bookings-heading" className="mt-16">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Your tickets</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="bookings-heading">
          My bookings
        </h2>
      </div>

      {error && (
        <p className="mt-6 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700" role="alert">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="py-12 text-center text-sm font-medium text-slate-500" role="status">
          Loading your bookings…
        </p>
      ) : error ? null : bookings.length === 0 ? (
        <p className="py-12 text-center text-sm font-medium text-slate-500">
          You haven't booked any events yet.
        </p>
      ) : (
        <div className="mt-7 grid gap-5 md:grid-cols-2">
          {bookings.map((booking) => {
            const event = booking.eventSnapshot ?? booking.event;
            const canCancel = booking.status === 'confirmed'
              && new Date(event.date).getTime() > Date.now();
            const isCancellingThisBooking = isCancelling === booking._id;

            return (
              <article
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                key={booking._id}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-slate-900">{event.name}</h3>
                    <p className="mt-1 text-sm text-slate-500">{event.venue}</p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                      booking.status === 'confirmed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                  </span>
                </div>

                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-sm">
                  <div>
                    <dt className="text-slate-500">Event date</dt>
                    <dd className="mt-1 font-semibold text-slate-800">{formatBookingDate(event.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Tickets</dt>
                    <dd className="mt-1 font-semibold text-slate-800">{booking.tickets}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Total</dt>
                    <dd className="mt-1 font-semibold text-slate-800">{Number(booking.totalPrice).toFixed(2)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Booked on</dt>
                    <dd className="mt-1 font-semibold text-slate-800">{formatBookingDate(booking.bookedAt)}</dd>
                  </div>
                </dl>

                {canCancel && (
                  <button
                    aria-label={`Cancel booking for ${event.name}`}
                    className="mt-5 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={Boolean(isCancelling)}
                    onClick={() => onCancel(booking._id)}
                    type="button"
                  >
                    {isCancellingThisBooking ? 'Cancelling…' : 'Cancel booking'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
