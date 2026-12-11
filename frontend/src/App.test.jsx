import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';

const userProfile = {
  id: 'user-123',
  name: 'Taylor Guest',
  email: 'taylor@example.com',
  role: 'user',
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
};

const booking = {
  _id: 'booking-123',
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
  sessionStorage.clear();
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
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Community Jazz Night')).toBeTruthy();
    expect(sessionStorage.getItem('event-booking-session')).toContain('signed-token');
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      '/api/auth/login',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetch.mock.calls[1][0]).toBe('/api/events');
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer signed-token');
    expect(screen.queryByRole('heading', { name: 'Manage events' })).toBeNull();
  });

  it('registers new users and reports API validation errors', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'registered-token' }))
      .mockResolvedValueOnce(jsonResponse([event]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ message: 'A valid email address is required' }, 400));

    render(<App />);

    await user.click(screen.getByRole('tab', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Full name'), userProfile.name);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Community Jazz Night')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.type(screen.getByLabelText('Email address'), 'invalid@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('A valid email address is required')).toBeTruthy();
    expect(fetch.mock.calls[0][0]).toBe('/api/auth/register');
  });

  it('submits event search filters and renders the matching result', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({ user: userProfile, token: 'signed-token' }))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([event]));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByText('No events match these filters.');

    await user.type(screen.getByLabelText('Event name'), 'Jazz');
    await user.selectOptions(screen.getByLabelText('Category'), 'concert');
    await user.click(screen.getByRole('button', { name: 'Search events' }));

    expect(await screen.findByText('Community Jazz Night')).toBeTruthy();
    await waitFor(() => {
      expect(fetch.mock.calls[3][0]).toContain('/api/events/search?');
      expect(fetch.mock.calls[3][0]).toContain('name=Jazz');
      expect(fetch.mock.calls[3][0]).toContain('category=concert');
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
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await user.clear(await screen.findByLabelText('Tickets for Community Jazz Night'));
    await user.type(screen.getByLabelText('Tickets for Community Jazz Night'), '2');
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    expect(await screen.findByText('Booking confirmed.')).toBeTruthy();
    expect(await screen.findByText('150.00')).toBeTruthy();
    expect(fetch.mock.calls[3][0]).toBe(`/api/events/${event._id}/book`);
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ tickets: 2 });
    expect(fetch.mock.calls[3][1].headers.Authorization).toBe('Bearer signed-token');
    expect(await screen.findByText('38 seats left')).toBeTruthy();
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
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await user.click(await screen.findByRole('button', { name: /Cancel booking/ }));

    expect(fetch.mock.calls[3][0]).toBe(`/api/bookings/${booking._id}/cancel`);
    expect(fetch.mock.calls[3][1].method).toBe('POST');
    expect(await screen.findByText('Booking cancelled.')).toBeTruthy();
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
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await screen.findByText('Community Jazz Night');
    await user.click(screen.getByRole('button', { name: 'Book tickets' }));

    expect(await screen.findByText('Not enough seats available')).toBeTruthy();
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('shows event-management controls only for admin accounts', async () => {
    const user = userEvent.setup();
    fetch
      .mockResolvedValueOnce(jsonResponse({
        user: { ...userProfile, role: 'admin' },
        token: 'admin-token',
      }))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]));

    render(<App />);
    await user.type(screen.getByLabelText('Email address'), userProfile.email);
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeTruthy();
  });
});
