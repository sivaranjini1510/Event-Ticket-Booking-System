import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminEventPanel from './AdminEventPanel.jsx';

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
  it('creates an event using the admin token and refreshes the event list', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    fetch.mockResolvedValueOnce(jsonResponse(event, 201));

    render(
      <AdminEventPanel
        events={[]}
        onMutation={onMutation}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    await user.type(screen.getByLabelText('Event code'), 'JAZZ-001');
    await user.type(screen.getByLabelText('Event name'), event.name);
    await user.type(screen.getByLabelText('Venue'), event.venue);
    await user.selectOptions(screen.getByLabelText('Category'), event.category);
    await user.type(screen.getByLabelText('Event date and time'), '2099-01-15T19:00');
    await user.type(screen.getByLabelText('Ticket price'), '75');
    await user.type(screen.getByLabelText('Seats available'), '40');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText('Event created.')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith(
      '/api/events',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer admin-token' }),
      }),
    );
    const requestBody = JSON.parse(fetch.mock.calls[0][1].body);
    expect(requestBody).toMatchObject({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      ticketPrice: event.ticketPrice,
      seatsAvailable: event.seatsAvailable,
    });
    expect(new Date(requestBody.date).toISOString()).toBe(requestBody.date);
    expect(onMutation).toHaveBeenCalledOnce();
  });

  it('updates, adds seats, and deletes an event with explicit confirmation', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn();
    fetch
      .mockResolvedValueOnce(jsonResponse({ ...event, name: 'Updated Jazz Night' }))
      .mockResolvedValueOnce(jsonResponse({ ...event, seatsAvailable: 48 }))
      .mockResolvedValueOnce(jsonResponse(null, 204));

    render(
      <AdminEventPanel
        events={[event]}
        onMutation={onMutation}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    const eventManagement = screen.getByRole('article', { name: 'Community Jazz Night management' });
    await user.click(within(eventManagement).getByRole('button', { name: 'Edit event' }));
    await user.clear(within(eventManagement).getByLabelText('Event name'));
    await user.type(within(eventManagement).getByLabelText('Event name'), 'Updated Jazz Night');
    await user.click(within(eventManagement).getByRole('button', { name: 'Save event' }));
    expect(await screen.findByText('Event updated.')).toBeTruthy();
    expect(fetch.mock.calls[0][0]).toBe(`/api/events/${event._id}`);
    expect(fetch.mock.calls[0][1].method).toBe('PUT');
    expect(JSON.parse(fetch.mock.calls[0][1].body).name).toBe('Updated Jazz Night');

    await user.type(within(eventManagement).getByLabelText('Additional seats'), '8');
    await user.click(within(eventManagement).getByRole('button', { name: 'Add seats' }));
    expect(await screen.findByText('Seats added.')).toBeTruthy();
    expect(fetch.mock.calls[1][0]).toBe(`/api/events/${event._id}/add-seats`);
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ seats: 8 });

    await user.click(within(eventManagement).getByRole('button', { name: 'Delete event' }));
    await user.click(within(eventManagement).getByRole('button', { name: 'Confirm delete' }));
    expect(await screen.findByText('Event deleted.')).toBeTruthy();
    expect(fetch.mock.calls[2][0]).toBe(`/api/events/${event._id}`);
    expect(fetch.mock.calls[2][1].method).toBe('DELETE');
    expect(onMutation).toHaveBeenCalledTimes(3);
  });

  it('shows API errors instead of claiming an event was created', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse({ message: 'An event with this event code already exists' }, 409));

    render(
      <AdminEventPanel
        events={[]}
        onMutation={vi.fn()}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    await user.type(screen.getByLabelText('Event code'), 'JAZZ-001');
    await user.type(screen.getByLabelText('Event name'), event.name);
    await user.type(screen.getByLabelText('Venue'), event.venue);
    await user.selectOptions(screen.getByLabelText('Category'), event.category);
    await user.type(screen.getByLabelText('Event date and time'), '2099-01-15T19:00');
    await user.type(screen.getByLabelText('Ticket price'), '75');
    await user.type(screen.getByLabelText('Seats available'), '40');
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    expect(await screen.findByText('An event with this event code already exists')).toBeTruthy();
    expect(screen.queryByText('Event created.')).toBeNull();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('surfaces the booking-history restriction when an event cannot be deleted', async () => {
    const user = userEvent.setup();
    fetch.mockResolvedValueOnce(jsonResponse({
      message: 'Events with booking history cannot be deleted',
    }, 409));

    render(
      <AdminEventPanel
        events={[event]}
        onMutation={vi.fn()}
        onUnauthorized={vi.fn()}
        token="admin-token"
      />,
    );

    const eventManagement = screen.getByRole('article', { name: 'Community Jazz Night management' });
    await user.click(within(eventManagement).getByRole('button', { name: 'Delete event' }));
    await user.click(within(eventManagement).getByRole('button', { name: 'Confirm delete' }));

    expect(await screen.findByText('Events with booking history cannot be deleted')).toBeTruthy();
    expect(screen.queryByText('Event deleted.')).toBeNull();
  });
});
