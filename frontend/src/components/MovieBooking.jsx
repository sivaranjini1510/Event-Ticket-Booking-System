import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../api.js';

const money = (value) => `₹${Number(value).toFixed(2)}`;

export default function MovieBooking({ token, attendee, onBook, bookingEventId, error, notice, initialShowId, onInitialShowHandled }) {
  const sectionRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [shows, setShows] = useState([]);
  const [city, setCity] = useState('');
  const [movieId, setMovieId] = useState('');
  const [showDate, setShowDate] = useState('');
  const [showId, setShowId] = useState('');
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [customer, setCustomer] = useState({ fullName: attendee?.name ?? '', email: attendee?.email ?? '', phoneNumber: '' });
  const [paymentMethod, setPaymentMethod] = useState('demo_upi');
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const controller = new AbortController();
    apiRequest('/api/movies/shows', { token, signal: controller.signal })
      .then((result) => setShows(Array.isArray(result) ? result : []))
      .catch((requestError) => { if (requestError.name !== 'AbortError') setLoadError(requestError.message); });
    return () => controller.abort();
  }, [token, isOpen]);

  useEffect(() => {
    if (!initialShowId) return;
    setIsOpen(true);
    requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [initialShowId]);

  useEffect(() => {
    if (!initialShowId || shows.length === 0) return;
    const selectedShow = shows.find((item) => item._id === initialShowId);
    if (!selectedShow) return;
    setCity(selectedShow.city);
    setMovieId(selectedShow.movieId?._id ?? '');
    setShowDate(new Date(selectedShow.startDateTime).toISOString().slice(0, 10));
    setShowId(selectedShow._id);
    setSelectedSeats([]);
    onInitialShowHandled?.();
  }, [initialShowId, onInitialShowHandled, shows]);

  const cities = useMemo(() => [...new Set(shows.map((show) => show.city))].sort(), [shows]);
  const cityShows = shows.filter((show) => show.city === city);
  const movies = useMemo(() => {
    const result = new Map();
    for (const show of cityShows) if (show.movieId?._id && !result.has(show.movieId._id)) result.set(show.movieId._id, show.movieId);
    return [...result.values()].sort((a, b) => a.movieName.localeCompare(b.movieName));
  }, [cityShows]);
  const movieShows = cityShows.filter((show) => show.movieId?._id === movieId);
  const movie = movieShows[0]?.movieId;
  const availableDates = [...new Set(movieShows.map((item) => new Date(item.startDateTime).toISOString().slice(0, 10)))];
  const datedShows = movieShows.filter((item) => new Date(item.startDateTime).toISOString().slice(0, 10) === showDate);
  const show = datedShows.find((item) => item._id === showId);
  const seatMap = show?.categoryDetails?.seatMap ?? [];
  const seatById = new Map(seatMap.map((seat) => [seat.seatNumber, seat]));
  const seatsForBooking = selectedSeats.map((seatId) => seatById.get(seatId)).filter(Boolean);
  const subtotal = seatsForBooking.reduce((sum, seat) => sum + Number(show?.ticketPrice ?? 0) * ({ REGULAR: 1, PREMIUM: 1.3, RECLINER: 1.8 }[seat.seatType] ?? 1), 0);
  const convenienceFee = selectedSeats.length * 30;
  const gst = subtotal * 0.18;
  const discount = couponCode === 'MOVIE10' ? subtotal * 0.1 : 0;
  const total = Math.max(0, subtotal + convenienceFee + gst - discount);
  const isBooking = showId === bookingEventId;
  const takenSeats = useMemo(() => {
    const reserved = new Set(show?.reservedSeats ?? []);
    let legacyBooked = Math.max(0, Number(show?.totalSeats ?? 0) - Number(show?.seatsAvailable ?? 0) - reserved.size);
    for (const seat of seatMap) {
      if (legacyBooked <= 0) break;
      if (!reserved.has(seat.seatNumber)) { reserved.add(seat.seatNumber); legacyBooked -= 1; }
    }
    return reserved;
  }, [show, seatMap]);

  function selectCity(value) {
    setCity(value); setMovieId(''); setShowDate(''); setShowId(''); setSelectedSeats([]); setCouponCode('');
  }
  function selectMovie(value) {
    setMovieId(value); setShowDate(''); setShowId(''); setSelectedSeats([]); setCouponCode('');
  }
  function selectShowDate(value) {
    setShowDate(value); setShowId(''); setSelectedSeats([]); setCouponCode('');
  }
  function selectShow(value) {
    setShowId(value); setSelectedSeats([]); setCouponCode('');
  }
  function applyCoupon() {
    if (couponInput.trim().toUpperCase() === 'MOVIE10') {
      setCouponCode('MOVIE10'); setCouponMessage('10% movie discount applied.');
    } else {
      setCouponCode(''); setCouponMessage('That coupon code is not valid.');
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (!show || selectedSeats.length === 0) return;
    const bookingSucceeded = await onBook(show._id, {
      ...customer,
      tickets: selectedSeats.length,
      selectedSeats,
      ticketType: 'GENERAL',
      movieBooking: true,
      paymentMethod,
      couponCode,
    });
    if (bookingSucceeded) {
      setIsOpen(false);
      setSelectedSeats([]);
      setShowId('');
    }
  }
  function updateCustomer(event) {
    setCustomer((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  if (!isOpen) return <section ref={sectionRef} aria-labelledby="movie-booking-heading" className="mb-8 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
    <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Movie tickets</p>
    <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-2xl font-bold text-slate-950" id="movie-booking-heading">Choose your movie and show</h2><p className="mt-1 text-sm text-slate-500">Browse theatre showtimes, choose seats, and book your movie tickets.</p></div>
      <button className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200" onClick={() => setIsOpen(true)} type="button">Browse movie shows</button>
    </div>
  </section>;

  return <section ref={sectionRef} aria-labelledby="movie-booking-heading" className="mb-8 rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-7">
    <div className="mb-6 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-600">Movie tickets</p>
        <h2 className="mt-1 text-2xl font-bold text-slate-950" id="movie-booking-heading">Choose your movie and show</h2>
        <p className="mt-1 text-sm text-slate-500">Select a city, movie, showtime, and seats. Review the full price before confirming your test payment.</p>
      </div>
      <button className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50" onClick={() => setIsOpen(false)} type="button">Close</button>
    </div>
    {loadError && <p className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{loadError}</p>}
    {shows.length === 0 && !loadError && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">No upcoming movie shows are available yet.</p>}
    {shows.length > 0 && <>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">City
          <select className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-3 font-normal" onChange={(event) => selectCity(event.target.value)} value={city}>
            <option value="">Choose a city</option>{cities.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700">Movie
          <select className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-3 font-normal" disabled={!city} onChange={(event) => selectMovie(event.target.value)} value={movieId}>
            <option value="">Choose a movie</option>{movies.map((item) => <option key={item._id} value={item._id}>{item.movieName}</option>)}
          </select>
        </label>
      </div>
      {movie && <article className="mt-5 grid gap-5 rounded-2xl bg-slate-50 p-4 sm:grid-cols-[160px_minmax(0,1fr)] sm:p-5">
        <img alt={`${movie.movieName} poster`} className="h-56 w-full rounded-xl object-cover sm:h-60" src={movie.posterUrl} />
        <div>
          <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700">{movie.genre}</span><span className="text-xs font-semibold text-slate-500">{movie.status}</span></div>
          <h3 className="mt-2 text-2xl font-bold text-slate-950">{movie.movieName}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{movie.story}</p>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
            {[['Language', movie.language], ['Format', movie.format], ['Duration', `${movie.durationMinutes} min`], ['Certification', movie.certification], ['Director', movie.directorName], ['Cast', movie.cast?.join(', ')], ['Release date', new Date(movie.releaseDate).toLocaleDateString()]].map(([term, detail]) => <div key={term}><dt className="text-xs text-slate-500">{term}</dt><dd className="mt-0.5 font-semibold text-slate-800">{detail}</dd></div>)}
          </dl>
          {movie.trailerUrl && <a className="mt-3 inline-block text-sm font-semibold text-indigo-700 underline" href={movie.trailerUrl} rel="noreferrer" target="_blank">Watch trailer</a>}
        </div>
      </article>}
      {movie && <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Available Show Date
          <select className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-3 font-normal" onChange={(event) => selectShowDate(event.target.value)} value={showDate}>
            <option value="">Choose a show date</option>{availableDates.map((date) => <option key={date} value={date}>{new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-slate-700">Show Time
          <select className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-3 font-normal" disabled={!showDate} onChange={(event) => selectShow(event.target.value)} value={showId}>
            <option value="">Choose a show time</option>{datedShows.map((item) => <option key={item._id} value={item._id}>{new Date(item.startDateTime).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · {item.venue} · Screen {item.screen} · {money(item.ticketPrice)}</option>)}
          </select>
        </label>
      </div>}
      {show && <form className="mt-6" onSubmit={submit}>
        <section aria-label="Movie theatre seat layout" className="rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="text-lg font-bold text-slate-900">{show.venue} · Screen {show.screen}</h3><p className="mt-1 text-sm text-slate-500">{new Date(show.startDateTime).toLocaleString()} · {show.categoryDetails.format}</p></div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold"><span className="text-emerald-700">● Available</span><span className="text-rose-700">● Booked</span><span className="text-indigo-700">● Selected</span></div>
          </div>
          <div className="mt-5 rounded-lg bg-slate-100 py-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-slate-500">Screen</div>
          <div className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-10" role="group" aria-label="Choose movie seats">
            {seatMap.map((seat) => {
              const taken = takenSeats.has(seat.seatNumber);
              const selected = selectedSeats.includes(seat.seatNumber);
              return <button aria-label={`${seat.seatNumber} ${seat.seatType.toLowerCase()} ${taken ? 'booked' : selected ? 'selected' : 'available'}`} aria-pressed={selected} className={`rounded-lg px-1 py-2 text-xs font-bold text-white transition disabled:cursor-not-allowed ${taken ? 'bg-rose-500' : selected ? 'bg-indigo-600' : 'bg-emerald-500 hover:bg-emerald-600'}`} disabled={taken} key={seat.seatNumber} onClick={() => setSelectedSeats((current) => selected ? current.filter((item) => item !== seat.seatNumber) : [...current, seat.seatNumber])} type="button">{seat.seatNumber.slice(1)}<span className="block text-[9px]">{seat.seatType.slice(0, 3)}</span></button>;
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-600"><span>Regular {money(show.ticketPrice)} / seat</span><span>Premium {money(show.ticketPrice * 1.3)} / seat</span><span>Recliner {money(show.ticketPrice * 1.8)} / seat</span></div>
        </section>
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-700">User Name<input autoComplete="name" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" name="fullName" onChange={updateCustomer} required value={customer.fullName} /></label>
            <label className="text-sm font-semibold text-slate-700">Email<input autoComplete="email" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" name="email" onChange={updateCustomer} required type="email" value={customer.email} /></label>
            <label className="text-sm font-semibold text-slate-700">Mobile Number<input autoComplete="tel" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5" name="phoneNumber" onChange={updateCustomer} required type="tel" value={customer.phoneNumber} /></label>
            <label className="text-sm font-semibold text-slate-700">Payment Method<select className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5" onChange={(event) => setPaymentMethod(event.target.value)} value={paymentMethod}><option value="demo_upi">UPI (test payment)</option><option value="demo_debit_card">Debit Card (test payment)</option><option value="demo_credit_card">Credit Card (test payment)</option><option value="demo_netbanking">Net Banking (test payment)</option></select></label>
            <div className="flex gap-2 sm:col-span-2"><label className="min-w-0 flex-1 text-sm font-semibold text-slate-700">Coupon Code<input className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 uppercase" onChange={(event) => setCouponInput(event.target.value)} placeholder="Enter MOVIE10" value={couponInput} /></label><button className="mt-6 h-11 rounded-lg border border-indigo-200 px-4 text-sm font-semibold text-indigo-700 hover:bg-indigo-50" onClick={applyCoupon} type="button">Apply</button></div>
            {couponMessage && <p className={`text-sm sm:col-span-2 ${couponCode ? 'text-emerald-700' : 'text-rose-700'}`} role="status">{couponMessage}</p>}
          </div>
          <dl className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
            <div className="flex justify-between"><dt>Number of tickets</dt><dd className="font-semibold">{selectedSeats.length}</dd></div>
            <div className="flex justify-between"><dt>Seat subtotal</dt><dd>{money(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Convenience fee</dt><dd>{money(convenienceFee)}</dd></div>
            <div className="flex justify-between"><dt>GST (18%)</dt><dd>{money(gst)}</dd></div>
            <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{money(discount)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold"><dt>Total amount</dt><dd>{money(total)}</dd></div>
            <p className="pt-2 text-xs text-slate-500">Test checkout records a successful payment but does not charge real money.</p>
            <button className="mt-2 w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 font-bold text-white shadow-md shadow-indigo-200 disabled:cursor-not-allowed disabled:opacity-50" disabled={selectedSeats.length === 0 || isBooking} type="submit">{isBooking ? 'Processing payment…' : 'Pay and book movie tickets'}</button>
          </dl>
        </div>
        {(error || notice) && <p className={`mt-4 rounded-xl p-3 text-sm ${error ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`} role={error ? 'alert' : 'status'}>{error || notice}</p>}
      </form>}
    </>}
  </section>;
}
