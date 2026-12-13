import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MovieBooking from './MovieBooking.jsx';

const movie = {
  _id: 'movie-1', movieId: 'MOV-001', movieName: 'The Chennai Story', genre: 'Drama',
  story: 'A family story.', posterUrl: 'https://example.com/poster.jpg', releaseDate: '2099-01-01',
  language: 'Tamil', format: 'IMAX', certification: 'U/A', durationMinutes: 142,
  directorName: 'Mira Rao', cast: ['Actor One', 'Actor Two'], status: 'Now Showing',
};
const show = {
  _id: 'show-1', city: 'Chennai', name: movie.movieName, venue: 'Gatherly Cinema', screen: '2',
  startDateTime: '2099-01-15T19:00:00.000Z', ticketPrice: 100, seatsAvailable: 10, totalSeats: 10,
  reservedSeats: ['S2'], movieId: movie,
  categoryDetails: {
    format: 'IMAX',
    seatMap: Array.from({ length: 10 }, (_, index) => ({
      seatNumber: `S${index + 1}`,
      seatType: index >= 8 ? 'RECLINER' : index >= 6 ? 'PREMIUM' : 'REGULAR',
    })),
  },
};

function jsonResponse(body) {
  return { ok: true, status: 200, json: async () => body };
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([show]))));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('MovieBooking', () => {
  it('selects a city, movie, show, seats, coupon and test payment then sends checkout details', async () => {
    const user = userEvent.setup();
    const onBook = vi.fn().mockResolvedValue(true);
    render(<MovieBooking token="user-token" attendee={{ name: 'Taylor Guest', email: 'taylor@gmail.com' }} onBook={onBook} />);

    await user.click(screen.getByRole('button', { name: 'Browse movie shows' }));
    await user.selectOptions(await screen.findByLabelText('City'), 'Chennai');
    await user.selectOptions(screen.getByLabelText('Movie'), 'movie-1');
    expect(screen.getByRole('heading', { name: 'The Chennai Story' })).toBeTruthy();
    expect(screen.getByText('A family story.')).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Available Show Date'), '2099-01-15');
    await user.selectOptions(screen.getByLabelText('Show Time'), 'show-1');
    await user.click(screen.getByRole('button', { name: 'S1 regular available' }));
    await user.click(screen.getByRole('button', { name: 'S7 premium available' }));
    await user.type(screen.getByLabelText('Mobile Number'), '+919876543210');
    await user.type(screen.getByLabelText('Coupon Code'), 'MOVIE10');
    await user.click(screen.getByRole('button', { name: 'Apply' }));
    await user.selectOptions(screen.getByLabelText('Payment Method'), 'demo_debit_card');
    expect(screen.getByText('₹308.40')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Pay and book movie tickets' }));

    await waitFor(() => expect(onBook).toHaveBeenCalledWith('show-1', expect.objectContaining({
      fullName: 'Taylor Guest', email: 'taylor@gmail.com', phoneNumber: '+919876543210',
      tickets: 2, selectedSeats: ['S1', 'S7'], paymentMethod: 'demo_debit_card', couponCode: 'MOVIE10',
    })));
    expect(await screen.findByRole('button', { name: 'Browse movie shows' })).toBeTruthy();
  });
});
