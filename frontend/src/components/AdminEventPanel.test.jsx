import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminEventPanel from './AdminEventPanel.jsx';

const event = {
  _id: 'event-123',
  eventCode: 'JAZZ-001',
  name: 'Community Jazz Night',
  venue: 'North Hall',
  city: 'Chennai',
  category: 'CONCERT_MUSIC_FESTIVAL',
  date: '2099-01-15T19:00:00.000Z',
  ticketPrice: 75,
  seatsAvailable: 40,
};

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AdminEventPanel', () => {
  const categoryGroups = [{
    name: 'LIVE ENTERTAINMENT & NIGHTLIFE',
    categories: [
      { value: 'CONCERT_MUSIC_FESTIVAL', label: 'Concerts & Music Festivals', fields: [{ name: 'artists', type: 'string[]', required: true }] },
      { value: 'ONLINE_HYBRID', label: 'Online & Hybrid', fields: [{ name: 'mode', type: 'enum', options: ['online', 'hybrid'], required: true }, { name: 'meetingLink', type: 'url', required: true, private: true }] },
    ],
  }];
  const stats = { totalEvents: 10, ticketsSold: 25, revenue: 24000, upcomingEvents: 8 };

  it('creates an event using the admin token and refreshes the event list', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse(event, 201));

    render(
      <AdminEventPanel
        onMutation={onMutation}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    await user.type(screen.getByLabelText('Event code'), 'JAZZ-001');
    await user.type(screen.getByLabelText('Event name'), event.name);
    await user.type(screen.getByLabelText('Venue'), event.venue);
    await user.type(screen.getByLabelText('City'), event.city);
    await screen.findByRole('option', { name: 'Concerts & Music Festivals' });
    await user.selectOptions(screen.getByLabelText('Category'), event.category);
    fireEvent.change(screen.getByLabelText('Event date and time date'), { target: { value: '2099-01-15' } });
    await user.clear(screen.getByRole('spinbutton', { name: 'Event date and time hour' }));
    await user.type(screen.getByRole('spinbutton', { name: 'Event date and time hour' }), '7');
    await user.selectOptions(screen.getByLabelText('Event date and time AM or PM'), 'PM');
    await user.type(screen.getByLabelText('Ticket price'), '75');
    await user.type(screen.getByLabelText('Total seats'), '40');
    await user.type(screen.getByLabelText('artists *'), 'Ananya Rao');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText('Event created.')).toBeTruthy();
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
      }),
    );
    const requestBody = JSON.parse(fetch.mock.calls[3][1].body);
    expect(requestBody).toMatchObject({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      ticketPrice: event.ticketPrice,
      seatsAvailable: event.seatsAvailable,
      totalSeats: event.seatsAvailable,
    });
    expect(new Date(requestBody.date).toISOString()).toBe(requestBody.date);
    expect(onMutation).toHaveBeenCalledOnce();
  });

  it('shows API errors instead of claiming an event was created', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse({
      message: 'An event with this event code already exists',
    }, 409));

    render(
      <AdminEventPanel
        onMutation={vi.fn()}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    await user.type(screen.getByLabelText('Event code'), 'JAZZ-001');
    await user.type(screen.getByLabelText('Event name'), event.name);
    await user.type(screen.getByLabelText('Venue'), event.venue);
    await user.type(screen.getByLabelText('City'), event.city);
    await screen.findByRole('option', { name: 'Concerts & Music Festivals' });
    await user.selectOptions(screen.getByLabelText('Category'), event.category);
    fireEvent.change(screen.getByLabelText('Event date and time date'), { target: { value: '2099-01-15' } });
    await user.clear(screen.getByRole('spinbutton', { name: 'Event date and time hour' }));
    await user.type(screen.getByRole('spinbutton', { name: 'Event date and time hour' }), '7');
    await user.selectOptions(screen.getByLabelText('Event date and time AM or PM'), 'PM');
    await user.type(screen.getByLabelText('Ticket price'), '75');
    await user.type(screen.getByLabelText('Total seats'), '40');
    await user.type(screen.getByLabelText('artists *'), 'Ananya Rao');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText('An event with this event code already exists')).toBeTruthy();
    expect(screen.queryByText('Event created.')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('renders private meeting link input when online events are selected', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([]));
    render(<AdminEventPanel onMutation={vi.fn()} onUnauthorized={vi.fn()} token="admin-token" />);

    await screen.findByRole('option', { name: 'Online & Hybrid' });
    await user.selectOptions(screen.getByLabelText('Category'), 'ONLINE_HYBRID');

    expect(screen.getByLabelText('meetingLink *')).toBeTruthy();
    expect(screen.getByText('Total events')).toBeTruthy();
  });

  it('adds seats to an existing event from the admin table', async () => {
    const user = userEvent.setup();
    const updatedEvent = { ...event, seatsAvailable: 50, totalSeats: 50 };
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([event])).mockResolvedValueOnce(jsonResponse(updatedEvent));

    render(
      <AdminEventPanel
        onMutation={vi.fn()}
        onUnauthorized={vi.fn()}
        token="admin-token"
        view="upcoming"
      />,
    );

    await user.type(await screen.findByLabelText(`Seats to add for ${event.name}`), '10');
    await user.click(screen.getByRole('button', { name: `Add seats for ${event.name}` }));

    expect(await screen.findByText('Seats added.')).toBeTruthy();
    expect(fetch.mock.calls[3][0]).toBe(`/api/events/${event._id}/add-seats`);
    expect(JSON.parse(fetch.mock.calls[3][1].body)).toEqual({ seats: 10 });
  });
});
