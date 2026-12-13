import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader } from '@zxing/browser';
import QRCode from 'qrcode';

function TicketQr({ booking }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let active = true;
    QRCode.toString(booking.qrPayload ?? `EVENT-TICKET:${booking.bookingReference}`, {
      type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 120,
    }).then((result) => { if (active) setSvg(result); });
    return () => { active = false; };
  }, [booking.bookingReference, booking.qrPayload]);

  return (
    <div aria-label={`Digital ticket QR code for ${booking.bookingReference}`} className="mt-4 grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-4 rounded-xl bg-slate-50 p-4 sm:gap-5">
      {svg && <div className="grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-lg bg-white p-1" dangerouslySetInnerHTML={{ __html: svg }} />}
      <div className="min-w-0 text-sm text-slate-600">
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
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [scannedBooking, setScannedBooking] = useState(null);
  const [printingBookingId, setPrintingBookingId] = useState(null);
  const videoRef = useRef(null);
  const bookingsRef = useRef(bookings);
  useEffect(() => { bookingsRef.current = bookings; }, [bookings]);

  useEffect(() => {
    if (!isScannerOpen || !videoRef.current) return undefined;
    let stopped = false;
    let controls;
    const reader = new BrowserQRCodeReader();
    reader.decodeFromVideoDevice(undefined, videoRef.current, (result, _error, scanControls) => {
      controls = scanControls;
      if (!result || stopped) return;
      const scannedValue = result.getText().trim();
      const reference = scannedValue.startsWith('EVENT-TICKET:')
        ? scannedValue.slice('EVENT-TICKET:'.length)
        : scannedValue;
      const booking = bookingsRef.current.find((item) => item.bookingReference === reference);
      if (booking) {
        controls.stop();
        setScannedBooking(booking);
        setScannerError('');
        setIsScannerOpen(false);
      } else {
        setScannerError('This QR code does not match a booking in your account.');
      }
    }).catch(() => {
      setScannerError('Camera access is unavailable. Allow camera access and try again.');
    });
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [isScannerOpen]);

  useEffect(() => {
    function clearPrintState() { setPrintingBookingId(null); }
    window.addEventListener('afterprint', clearPrintState);
    return () => window.removeEventListener('afterprint', clearPrintState);
  }, []);

  function printTicket(bookingId) {
    setPrintingBookingId(bookingId);
    window.setTimeout(() => window.print(), 0);
  }
  const visibleBookings = bookings.filter((booking) => {
    const event = booking.eventSnapshot ?? (typeof booking.event === 'object' ? booking.event : null);
    if (booking.status === 'cancelled') return activeTab === 'cancelled';
    const hasFutureDate = new Date(event?.date).getTime() > Date.now();
    return activeTab === (hasFutureDate ? 'upcoming' : 'past');
  });
  return (
    <section aria-labelledby="bookings-heading" className="mt-16 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-indigo-600">Your tickets</p>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900" id="bookings-heading">
          My bookings
        </h2>
        </div>
        <button
          className="no-print rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100"
          onClick={() => { setScannerError(''); setIsScannerOpen(true); }}
          type="button"
        >Scan ticket</button>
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
                className={`rounded-2xl border border-slate-200 bg-white p-6 shadow-sm ${printingBookingId === booking._id && !scannedBooking ? 'print-ticket' : ''}`}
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
                  {event.category === 'MOVIES' && <>
                    <div><dt className="text-slate-500">Theatre</dt><dd className="mt-1 font-semibold text-slate-800">{event.venue}{event.city ? `, ${event.city}` : ''}</dd></div>
                    {event.screen && <div><dt className="text-slate-500">Screen</dt><dd className="mt-1 font-semibold text-slate-800">{event.screen}</dd></div>}
                  </>}
                </dl>

                <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                  {event.category === 'MOVIES' && Object.entries(event.categoryDetails ?? {})
                    .filter(([key]) => ['genre', 'language', 'format', 'certification', 'durationMinutes', 'directorName', 'cast'].includes(key))
                    .map(([key, value]) => <div key={key}><dt className="capitalize text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 font-semibold">{Array.isArray(value) ? value.join(', ') : key === 'durationMinutes' ? `${value} min` : value}</dd></div>)}
                  {booking.attendee?.fullName && <div><dt className="text-slate-500">Attendee</dt><dd className="mt-1 font-semibold">{booking.attendee.fullName}</dd></div>}
                  {booking.attendee?.email && <div><dt className="text-slate-500">Email</dt><dd className="mt-1 font-semibold">{booking.attendee.email}</dd></div>}
                  {booking.attendee?.phoneNumber && <div><dt className="text-slate-500">Phone</dt><dd className="mt-1 font-semibold">{booking.attendee.phoneNumber}</dd></div>}
                  {booking.ticketType && <div><dt className="text-slate-500">Ticket type</dt><dd className="mt-1 font-semibold">{booking.ticketType}</dd></div>}
                  {booking.selectedSeats?.length > 0 && <div><dt className="text-slate-500">Seats</dt><dd className="mt-1 font-semibold">{booking.selectedSeats.map((seat) => seat.slice(1)).join(', ')}</dd></div>}
                  {booking.selectedSeatTypes?.length > 0 && <div><dt className="text-slate-500">Seat types</dt><dd className="mt-1 font-semibold">{booking.selectedSeatTypes.join(', ')}</dd></div>}
                  {booking.couponCode && <div><dt className="text-slate-500">Coupon</dt><dd className="mt-1 font-semibold">{booking.couponCode}</dd></div>}
                  {booking.priceBreakdown && <div className="col-span-2"><dt className="text-slate-500">Price breakdown</dt><dd className="mt-1 font-semibold">Seats {Number(booking.priceBreakdown.subtotal).toFixed(2)} · Fee {Number(booking.priceBreakdown.convenienceFee).toFixed(2)} · GST {Number(booking.priceBreakdown.gst).toFixed(2)} · Discount −{Number(booking.priceBreakdown.discount).toFixed(2)}</dd></div>}
                  {booking.paymentMethod && <div><dt className="text-slate-500">Payment method</dt><dd className="mt-1 font-semibold">{booking.paymentMethod.replace('demo_', '').toUpperCase()} (test)</dd></div>}
                  {Object.entries(booking.additionalDetails ?? {}).map(([key, value]) => (
                    <div key={key}><dt className="capitalize text-slate-500">{key.replace(/([A-Z])/g, ' $1')}</dt><dd className="mt-1 font-semibold">{value}</dd></div>
                  ))}
                </dl>
                {booking.status === 'confirmed' && <TicketQr booking={booking} />}

                {booking.status === 'confirmed' && (
                  <button className="no-print mt-4 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-indigo-100" onClick={() => printTicket(booking._id)} type="button">
                    Print ticket
                  </button>
                )}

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
      {isScannerOpen && (
        <div aria-labelledby="scan-ticket-title" aria-modal="true" className="no-print fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" role="dialog">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900" id="scan-ticket-title">Scan your ticket</h3>
                <p className="mt-1 text-sm text-slate-500">Point your camera at the ticket QR code.</p>
              </div>
              <button aria-label="Close scanner" className="rounded-lg px-3 py-1 text-xl text-slate-500 hover:bg-slate-100" onClick={() => setIsScannerOpen(false)} type="button">×</button>
            </div>
            <video className="mt-5 aspect-video w-full rounded-xl bg-slate-950 object-cover" playsInline ref={videoRef} />
            {scannerError && <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-700" role="alert">{scannerError}</p>}
          </div>
        </div>
      )}
      {scannedBooking && (() => {
        const scannedEvent = scannedBooking.eventSnapshot
          ?? (typeof scannedBooking.event === 'object' ? scannedBooking.event : null);
        if (!scannedEvent) return null;
        return (
          <div aria-labelledby="scanned-ticket-title" aria-modal="true" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/60 p-4" role="dialog">
            <article className={`ticket-print-area w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl ${printingBookingId === scannedBooking._id ? 'print-ticket' : ''}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Digital ticket</p>
                  <h3 className="mt-2 text-xl font-bold text-slate-900" id="scanned-ticket-title">{scannedEvent.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{scannedEvent.venue}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${scannedBooking.status === 'confirmed' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {scannedBooking.status}
                </span>
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-100 py-4 text-sm">
                <div><dt className="text-slate-500">Booking ID</dt><dd className="mt-1 font-bold text-slate-900">{scannedBooking.bookingReference}</dd></div>
                <div><dt className="text-slate-500">Tickets</dt><dd className="mt-1 font-semibold">{scannedBooking.tickets} · {scannedBooking.ticketType}</dd></div>
                {scannedBooking.selectedSeats?.length > 0 && <div><dt className="text-slate-500">Seats</dt><dd className="mt-1 font-semibold">{scannedBooking.selectedSeats.map((seat) => seat.slice(1)).join(', ')}</dd></div>}
                {scannedBooking.selectedSeatTypes?.length > 0 && <div><dt className="text-slate-500">Seat types</dt><dd className="mt-1 font-semibold">{scannedBooking.selectedSeatTypes.join(', ')}</dd></div>}
                {scannedEvent.category === 'MOVIES' && scannedEvent.screen && <div><dt className="text-slate-500">Screen</dt><dd className="mt-1 font-semibold">{scannedEvent.screen}</dd></div>}
                <div><dt className="text-slate-500">Total amount</dt><dd className="mt-1 font-semibold">₹{Number(scannedBooking.totalPrice).toFixed(2)}</dd></div>
                <div><dt className="text-slate-500">Attendee</dt><dd className="mt-1 font-semibold">{scannedBooking.attendee?.fullName ?? '—'}</dd></div>
                <div><dt className="text-slate-500">Event date</dt><dd className="mt-1 font-semibold">{formatBookingDate(scannedEvent.date)}</dd></div>
              </dl>
              {scannedBooking.status === 'confirmed' && <TicketQr booking={scannedBooking} />}
              <div className="no-print mt-5 flex justify-end gap-3">
                <button className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700" onClick={() => { setScannedBooking(null); setPrintingBookingId(null); }} type="button">Close</button>
                {scannedBooking.status === 'confirmed' && <button className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white" onClick={() => printTicket(scannedBooking._id)} type="button">Print ticket</button>}
              </div>
            </article>
          </div>
        );
      })()}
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
