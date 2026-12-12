import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

function TicketQr({ booking }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toString(booking.qrPayload ?? `EVENT-TICKET:${booking.bookingReference}`, {
      type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 160,
    }).then((result) => { if (active) setSvg(result); });
    return () => { active = false; };
  }, [booking.bookingReference, booking.qrPayload]);

  return (
    <div aria-label={`Digital ticket QR code for ${booking.bookingReference}`} className="mt-4 flex items-center gap-4 rounded-xl bg-slate-50 p-3">
      {svg && <div className="h-32 w-32 shrink-0" dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="text-sm text-slate-600">
        <p className="font-semibold text-slate-900">Digital ticket</p>
        <p>Show this QR code at the event.</p>
      </div>
    </div>
  );
}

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
  const [activeTab, setActiveTab] = useState('upcoming');
  const [pendingCancel, setPendingCancel] = useState(null);
  const visibleBookings = bookings.filter((booking) => {
    const event = booking.eventSnapshot ?? (typeof booking.event === 'object' ? booking.event : null);
    if (booking.status === 'cancelled') return activeTab === 'cancelled';
    const hasFutureDate = new Date(event?.date).getTime() > Date.now();
    return activeTab === (hasFutureDate ? 'upcoming' : 'past');
  });
  return (
    <section aria-labelledby="bookings-heading" className="mt-16 scroll-mt-24">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Your tickets</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="bookings-heading">
          My bookings
        </h2>
      </div>

      <div aria-label="Booking status filters" className="mt-6 flex gap-2" role="tablist">
        {['upcoming', 'past', 'cancelled'].map((tab) => (
          <button
            aria-selected={activeTab === tab}
            className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${activeTab === tab ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}
            key={tab}
            onClick={() => setActiveTab(tab)}
            role="tab"
            type="button"
          >{tab}</button>
        ))}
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
      ) : error ? null : visibleBookings.length === 0 ? (
        <p className="py-12 text-center text-sm font-medium text-slate-500">
          {bookings.length === 0 ? "You haven't booked any events yet." : `No ${activeTab} bookings.`}
        </p>
      ) : (
        <div className="mt-7 grid gap-5 md:grid-cols-2">
          {visibleBookings.map((booking) => {
            const event = booking.eventSnapshot
              ?? (typeof booking.event === 'object' ? booking.event : null);
            if (!event) {
              return null;
            }
            const canCancel = booking.canCancel ?? (booking.status === 'confirmed'
              && new Date(event.date).getTime() > Date.now());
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
                  <div>
                    <dt className="text-slate-500">Booking reference</dt>
                    <dd className="mt-1 font-semibold text-slate-800">{booking.bookingReference ?? '—'}</dd>
                  </div>
                </dl>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                  {booking.attendee?.fullName && <div><dt className="text-slate-500">Attendee</dt><dd className="mt-1 font-semibold">{booking.attendee.fullName}</dd></div>}
                  {booking.attendee?.email && <div><dt className="text-slate-500">Email</dt><dd className="mt-1 font-semibold">{booking.attendee.email}</dd></div>}
                  {booking.attendee?.phoneNumber && <div><dt className="text-slate-500">Phone</dt><dd className="mt-1 font-semibold">{booking.attendee.phoneNumber}</dd></div>}
                  {booking.ticketType && <div><dt className="text-slate-500">Ticket type</dt><dd className="mt-1 font-semibold">{booking.ticketType}</dd></div>}
                  {booking.paymentMethod && <div><dt className="text-slate-500">Payment method</dt><dd className="mt-1 font-semibold">{booking.paymentMethod.replace('demo_', '').toUpperCase()} (test)</dd></div>}
                  {Object.entries(booking.additionalDetails ?? {}).map(([key, value]) => (
                    <div key={key}><dt className="capitalize text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 font-semibold">{value}</dd></div>
                  ))}
                </dl>
                {booking.status === 'confirmed' && <TicketQr booking={booking} />}

                {canCancel && (
                  <button
                    aria-label={`Cancel booking for ${event.name}`}
                    className="mt-5 rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={Boolean(isCancelling)}
                    onClick={() => setPendingCancel(booking)}
                    type="button"
                  >
                    {isCancellingThisBooking ? 'Cancelling…' : 'Cancel booking'}
                  </button>
                )}
                {booking.status === 'confirmed' && event.meetingLink && (
                  <a className="mt-4 inline-block font-semibold text-indigo-700 underline" href={event.meetingLink} rel="noreferrer" target="_blank">
                    Join online event
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
      {pendingCancel && (
        <div aria-labelledby="cancel-booking-title" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4" role="dialog">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold" id="cancel-booking-title">Cancel this booking?</h3>
            <p className="mt-2 text-sm text-slate-600">Seats will be released back to the event.</p>
            <div className="mt-5 flex justify-end gap-3">
              <button className="rounded-lg px-4 py-2 font-semibold text-slate-600" onClick={() => setPendingCancel(null)} type="button">Keep booking</button>
              <button
                className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white"
                disabled={Boolean(isCancelling)}
                onClick={() => { onCancel(pendingCancel._id); setPendingCancel(null); }}
                type="button"
              >Confirm cancellation</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
