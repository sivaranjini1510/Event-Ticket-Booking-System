import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

const userProfile = {
  id: 'user-123',
  name: 'Taylor Guest',
  email: 'taylor@gmail.com',
  role: 'USER',
};

const event = {
  _id: 'event-123',
  eventCode: 'JAZZ-001',
  name: 'Community Jazz Night',
  venue: 'North Hall',
  category: 'concert',
  date: '2099-01-15T19:00:00.000Z',
  ticketPrice: 75,
  seatsAvailable: 40,
  totalSeats: 40,
  reservedSeats: [],
};

const booking = {
  _id: 'booking-123',
  bookingReference: 'BK-ABC123',
  event: event._id,
  tickets: 2,
  totalPrice: 150,
  bookedAt: '2026-01-01T10:00:00.000Z',
  status: 'confirmed',
  eventSnapshot: {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    date: event.date,
    ticketPrice: event.ticketPrice,
  },
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App authentication and event discovery', () => {
  it('signs in, stores the session, and loads upcoming events with the token', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]));

    render(<App />);

    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'Search Events' })[0]);

    expect(await screen.findAllByText('Community Jazz Night')).toBeTruthy();
    expect(localStorage.getItem('event-booking-session')).toContain('signed-token');
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetch.mock.calls[1][0]).toBe('/api/events');
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer signed-token');
    expect(screen.queryByRole('heading', { name: 'Manage events' })).toBeNull();
  });

  it('sends only credentials during sign-in so the server determines the role', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse({
      message: 'Invalid email or password',
    }, 401));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ email: userProfile.email, password: 'Secure@password1' });
    expect(localStorage.getItem('event-booking-session')).toBeNull();
  });

  it('validates Gmail addresses and registration passwords in the form', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('tab', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Full name'), userProfile.name);
    await user.type(screen.getByLabelText('Email address'), 'taylor@example.org');
    await user.type(screen.getByLabelText('Password'), 'passwordwithoutspecial');

    expect(screen.getByLabelText('Email address').validity.valid).toBe(false);
    expect(screen.getByLabelText('Password').validity.valid).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('registers new users and reports API validation errors', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'registered-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ message: 'The login request was rejected' }, 400));

    render(<App />);

    await user.click(screen.getByRole('tab', { name: 'Create account' }));
    expect(screen.queryByLabelText('Account type')).toBeNull();
    await user.type(screen.getByLabelText('Full name'), userProfile.name);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await user.click(screen.getAllByRole('button', { name: 'Search Events' })[0]);
    expect(await screen.findAllByText('Community Jazz Night')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.type(screen.getByLabelText('Email address'), 'invalid@example.org');
    expect(screen.getByLabelText('Email address').validity.valid).toBe(false);
    await user.clear(screen.getByLabelText('Email address'));
    await user.type(screen.getByLabelText('Email address'), 'unknown@gmail.com');
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('The login request was rejected')).toBeTruthy();
    expect(fetch.mock.calls[0][0]).toBe('/api/auth/register');
  });

  it('submits event search filters and renders the matching result', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([event]));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'Search Events' })[0]);
    expect(await screen.findAllByText('Community Jazz Night')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Search Events' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Book Events' })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Book tickets' })).toBeTruthy();

    await user.type(screen.getByLabelText('Search'), 'Jazz');
    await user.selectOptions(screen.getByLabelText('Category'), 'CONCERT_MUSIC_FESTIVAL');
    await user.click(screen.getByRole('button', { name: 'Search events' }));

    expect(await screen.findAllByText('Community Jazz Night')).toBeTruthy();
    await waitFor(() => {
      expect(fetch.mock.calls[3][0]).toContain('/api/events/search?');
      expect(fetch.mock.calls[3][0]).toContain('q=Jazz');
      expect(fetch.mock.calls[3][0]).toContain('category=CONCERT_MUSIC_FESTIVAL');
    });
  });

  it('books tickets, shows booking history, and refreshes available seats', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse(booking, 201))
      .mockResolvedValueOnce(jsonResponse([{ ...event, seatsAvailable: 38 }]))
      .mockResolvedValueOnce(jsonResponse([booking]));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'Search Events' })[0]);

    await screen.findByRole('button', { name: 'Book tickets' });
    expect(screen.queryByLabelText('Tickets for Community Jazz Night')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));
    await user.clear(screen.getByLabelText('Number of tickets'));
    await user.type(screen.getByLabelText('Number of tickets'), '2');
    await user.type(screen.getByLabelText('Phone number'), '+919876543210');
    await user.type(screen.getByLabelText('Participant names (one per ticket)'), 'Taylor Guest, Sam Guest');
    await user.click(screen.getByRole('button', { name: 'Seat 1, available' }));
    await user.click(screen.getByRole('button', { name: 'Seat 2, available' }));
    await user.click(screen.getByRole('button', { name: 'Pay and confirm booking' }));

    expect(await screen.findByText('Booking confirmed.')).toBeTruthy();
    expect(await screen.findAllByText('BK-ABC123')).toBeTruthy();
    const digitalTicket = await screen.findByLabelText('Digital ticket QR code for BK-ABC123');
    await waitFor(() => expect(digitalTicket.querySelector('svg')).toBeTruthy());
    expect(await screen.findByText('150.00')).toBeTruthy();
    expect(fetch.mock.calls[3][0]).toBe(`/api/events/${event._id}/book`);
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toMatchObject({
      tickets: 2,
      selectedSeats: ['S1', 'S2'],
      fullName: userProfile.name,
      email: userProfile.email,
      phoneNumber: '+919876543210',
      ticketType: 'GENERAL',
      paymentMethod: 'demo_card',
      additionalDetails: { participantDetails: 'Taylor Guest, Sam Guest' },
    });
    expect(fetch.mock.calls[3][1].headers.Authorization).toBe('Bearer signed-token');
    expect(await screen.findAllByText('38 seats left')).toBeTruthy();
  });

  it('cancels an eligible booking and refreshes the booking history', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([booking]))
      .mockResolvedValueOnce(jsonResponse({ ...booking, status: 'cancelled' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([{ ...booking, status: 'cancelled' }]));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'My Bookings' })[0]);

    await user.click(await screen.findByRole('button', { name: /Cancel booking/ }));
    await user.click(await screen.findByRole('button', { name: 'Confirm cancellation' }));

    expect(fetch.mock.calls[3][0]).toBe(`/api/bookings/${booking._id}/cancel`);
    expect(fetch.mock.calls[3][1].method).toBe('POST');
    expect(await screen.findByText('Booking cancelled.')).toBeTruthy();
    await user.click(screen.getByRole('tab', { name: 'cancelled' }));
    expect(await screen.findByText('Cancelled')).toBeTruthy();
  });

  it('shows the server reason when a ticket booking is rejected', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ message: 'Not enough seats available' }, 409));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'Search Events' })[0]);
    await screen.findAllByText('Community Jazz Night');
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));
    await user.type(screen.getByLabelText('Phone number'), '+919876543210');
    await user.click(screen.getByRole('button', { name: 'Seat 1, available' }));
    await user.click(screen.getByRole('button', { name: 'Pay and confirm booking' }));

    expect(await screen.findByText('Not enough seats available')).toBeTruthy();
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('shows event-management controls only for admin accounts', async () => {
    const user = userEvent.setup();
    fetch.mockImplementation((path) => {
      if (path === '/api/auth/login') {
        return Promise.resolve(jsonResponse({ user: { ...userProfile, role: 'ADMIN' }, token: 'admin-token' }));
      }
      if (path === '/api/events/categories') return Promise.resolve(jsonResponse([]));
      if (path === '/api/events/mine') return Promise.resolve(jsonResponse([event]));
      if (path === '/api/events') return Promise.resolve(jsonResponse([event]));
      return Promise.resolve(jsonResponse([]));
    });

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'Secure@password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await user.click(screen.getAllByRole('button', { name: 'Create Events' })[0]);

    expect(await screen.findByRole('heading', { name: 'Create events' })).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: 'Upcoming Events' })[0]);
    expect(await screen.findAllByText('Community Jazz Night')).toBeTruthy();
    expect(screen.getByText('Your upcoming events')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Book Events' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Browse Events' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Search Events' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'My bookings' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Book tickets' })).toBeNull();
  });
});
