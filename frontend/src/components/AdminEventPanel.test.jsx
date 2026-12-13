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
    name: 'LIVE ENTERTAINMENT',
    categories: [
      { value: 'CONCERT_MUSIC_FESTIVAL', label: 'Concerts & Music Festivals', fields: [{ name: 'artists', type: 'string[]', required: true }] },
      { value: 'MOVIES', label: 'Movies', fields: [] },
      { value: 'ONLINE_HYBRID', label: 'Online & Hybrid', fields: [{ name: 'mode', type: 'enum', options: ['online', 'hybrid'], required: true }, { name: 'meetingLink', type: 'url', required: true, private: true }] },
    ],
  }];
  const stats = { totalEvents: 10, ticketsSold: 25, revenue: 24000, upcomingEvents: 8 };

  it('creates an event using the admin token and refreshes the event list', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse(event, 201));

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
    await user.type(screen.getByLabelText('City', { selector: '#create-event-city' }), event.city);
    await screen.findByRole('option', { name: 'Concerts & Music Festivals' });
    await user.selectOptions(screen.getByLabelText('Listing type'), event.category);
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
    const requestBody = JSON.parse(fetch.mock.calls[5][1].body);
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
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse({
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
    await user.type(screen.getByLabelText('City', { selector: '#create-event-city' }), event.city);
    await screen.findByRole('option', { name: 'Concerts & Music Festivals' });
    await user.selectOptions(screen.getByLabelText('Listing type'), event.category);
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
    expect(fetch).toHaveBeenCalledTimes(6);
  });

  it('renders private meeting link input when online events are selected', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups)).mockResolvedValueOnce(jsonResponse(stats)).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([])).mockResolvedValueOnce(jsonResponse([]));
    render(<AdminEventPanel onMutation={vi.fn()} onUnauthorized={vi.fn()} token="admin-token" />);

    await screen.findByRole('option', { name: 'Online & Hybrid' });
    await user.selectOptions(screen.getByLabelText('Listing type'), 'ONLINE_HYBRID');

    expect(screen.getByLabelText('meetingLink *')).toBeTruthy();
    expect(screen.getByText('Total events')).toBeTruthy();
  });

  it('shows movie-specific fields without event ticket inventory and adds a separate show form', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValue(jsonResponse([]));
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups))
      .mockResolvedValueOnce(jsonResponse(stats))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse({ _id: 'movie-1', movieName: 'The Chennai Story' }, 201));
    render(<AdminEventPanel onMutation={vi.fn()} onUnauthorized={vi.fn()} token="admin-token" />);

    const listingType = await screen.findByLabelText('Listing type');
    expect(screen.queryByRole('heading', { name: 'Show Management' })).toBeNull();
    await user.selectOptions(listingType, 'MOVIES');
    expect(screen.getByLabelText('Movie ID')).toBeTruthy();
    expect(screen.getByLabelText('Movie Name')).toBeTruthy();
    expect(screen.getByLabelText('Movie story')).toBeTruthy();
    expect(screen.getByLabelText('Movie Status')).toBeTruthy();
    expect(screen.queryByLabelText('Event code')).toBeNull();
    expect(screen.queryByLabelText('Ticket price')).toBeNull();
    expect(screen.queryByLabelText('Total seats')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Show Management' })).toBeTruthy();

    await user.type(screen.getByLabelText('Movie ID'), 'MOV-001');
    await user.type(screen.getByLabelText('Movie Name'), 'The Chennai Story');
    await user.selectOptions(screen.getByLabelText('Category'), 'Drama');
    await user.type(screen.getByLabelText('Movie story'), 'A family story set in Chennai.');
    await user.type(screen.getByLabelText('Poster URL'), 'https://example.com/poster.jpg');
    await user.type(screen.getByLabelText('Release Date'), '2027-01-15');
    await user.type(screen.getByLabelText('Language'), 'Tamil');
    await user.selectOptions(screen.getByLabelText('Format'), 'IMAX');
    await user.selectOptions(screen.getByLabelText('Certification'), 'U/A');
    await user.type(screen.getByLabelText('Duration in Minutes'), '142');
    await user.type(screen.getByLabelText('Director Name'), 'Mira Rao');
    await user.type(screen.getByLabelText('Cast (comma-separated)'), 'Actor One, Actor Two');
    await user.type(screen.getByLabelText('Trailer URL'), 'https://example.com/trailer');
    await user.click(screen.getByRole('button', { name: 'Add movie' }));

    expect(await screen.findByText(/Schedule a theatre show below/)).toBeTruthy();
    const request = fetch.mock.calls[5];
    expect(request[0]).toBe('/api/movies');
    expect(JSON.parse(request[1].body)).toMatchObject({
      movieId: 'MOV-001', movieName: 'The Chennai Story', genre: 'Drama', format: 'IMAX',
      certification: 'U/A', durationMinutes: '142', directorName: 'Mira Rao', cast: 'Actor One, Actor Two',
    });
  }, 15000);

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

  it('offers edit, add-seat, and delete actions for movie shows', async () => {
    const user = userEvent.setup();
    const movieShow = {
      ...event,
      name: 'The Chennai Story',
      eventCode: 'SHOW-MOV-001',
      category: 'MOVIES',
      venue: 'Gatherly Cinema',
      screen: '2',
      categoryDetails: { language: 'Tamil', format: 'IMAX', certification: 'U/A', durationMinutes: 142 },
    };
    fetch.mockResolvedValueOnce(jsonResponse(categoryGroups))
      .mockResolvedValueOnce(jsonResponse(stats))
      .mockResolvedValueOnce(jsonResponse([movieShow]));
    render(<AdminEventPanel onMutation={vi.fn()} onUnauthorized={vi.fn()} token="admin-token" view="upcoming" />);

    await screen.findByText('The Chennai Story');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add seats for The Chennai Story' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete The Chennai Story' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByLabelText('Theatre Name')).toBeTruthy();
    expect(screen.getByLabelText('Screen')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save show' })).toBeTruthy();
  });
});
