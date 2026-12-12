import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStorage } from '../api/client';
import * as services from '../api/services';
import App from '../App';
import { AdminDashboard } from './AdminDashboard';
import type { BookingItem, EventItem } from '../types';

vi.mock('../api/services');

const mockEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'CONF-2026',
    name: 'Tech Summit 2026',
    venue: 'Main Hall',
    category: 'Technology',
    eventDate: '2026-12-20T18:00:00.000Z',
    ticketPrice: 75,
    totalCapacity: 100,
    availableSeats: 80,
  },
];

const mockBookings: BookingItem[] = [
  {
    id: 'bkg-1',
    userId: 'usr-1',
    user: { id: 'usr-1', name: 'Alice', email: 'alice@example.com' },
    eventId: 'evt-1',
    eventName: 'Tech Summit 2026',
    quantity: 2,
    totalPrice: '150',
    bookingDate: '2026-12-10T10:00:00.000Z',
    status: 'CONFIRMED',
  },
];

describe('Admin Panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(services.fetchEvents).mockResolvedValue({
      events: mockEvents,
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });
    vi.mocked(services.fetchMyBookings).mockResolvedValue([]);
    vi.mocked(services.fetchAllBookings).mockResolvedValue(mockBookings);
  });

  it('does not show Admin Panel button to normal USER', async () => {
    tokenStorage.setTokens('user-token', 'user-refresh');
    vi.mocked(services.getMe).mockResolvedValue({
      id: 'usr-1',
      name: 'Alice',
      email: 'alice@example.com',
      role: 'USER',
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByText('Alice').length).toBeGreaterThan(0);
    });
    expect(screen.queryByRole('button', { name: 'Admin Panel' })).not.toBeInTheDocument();
  });

  it('shows Admin Panel to ADMIN user and displays summary and bookings', async () => {
    tokenStorage.setTokens('admin-token', 'admin-refresh');
    vi.mocked(services.getMe).mockResolvedValue({
      id: 'adm-1',
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'ADMIN',
    });

    render(<App />);

    const adminBtn = await screen.findByRole('button', { name: 'Admin Panel' });
    fireEvent.click(adminBtn);

    expect(await screen.findByText('Admin Dashboard')).toBeInTheDocument();
    expect(screen.getByText('All Bookings')).toBeInTheDocument();
    expect(await screen.findByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByText('1 Confirmed / 0 Cancelled')).toBeInTheDocument();
  });

  it('allows admin to create, edit, and delete events', async () => {
    const onEventsChanged = vi.fn();

    vi.mocked(services.createEvent).mockResolvedValue({
      ...mockEvents[0],
      id: 'evt-2',
      eventCode: 'NEW-2026',
      name: 'New Event',
    });
    vi.mocked(services.updateEvent).mockResolvedValue({
      ...mockEvents[0],
      name: 'Updated Tech Summit',
    });
    vi.mocked(services.deleteEvent).mockResolvedValue();

    render(
      <AdminDashboard
        events={mockEvents}
        eventsLoading={false}
        onEventsChanged={onEventsChanged}
      />
    );

    // Create event
    fireEvent.change(screen.getByLabelText('Event Name'), { target: { value: 'New Event' } });
    fireEvent.change(screen.getByLabelText('Unique Event Code'), { target: { value: 'NEW-2026' } });
    fireEvent.change(screen.getByLabelText('Venue'), { target: { value: 'Arena' } });
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Music' } });
    fireEvent.change(screen.getByLabelText('Event Date'), { target: { value: '2026-12-25T19:00' } });
    fireEvent.change(screen.getByLabelText('Ticket Price ($)'), { target: { value: '50' } });
    fireEvent.change(screen.getByLabelText('Total Seats'), { target: { value: '150' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Create Event' }).closest('form')!);

    await waitFor(() => {
      expect(services.createEvent).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Event created successfully.')).toBeInTheDocument();

    // Edit event
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const nameInput = screen.getByLabelText('Event Name');
    fireEvent.change(nameInput, { target: { value: 'Updated Tech Summit' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Update Event' }).closest('form')!);

    await waitFor(() => {
      expect(services.updateEvent).toHaveBeenCalledWith(
        'evt-1',
        expect.objectContaining({ name: 'Updated Tech Summit' })
      );
    });
    expect(screen.getByText('Event updated successfully.')).toBeInTheDocument();

    // Delete event
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(services.deleteEvent).toHaveBeenCalledWith('evt-1');
    });
    expect(screen.getByText('Event deleted successfully.')).toBeInTheDocument();
  });

  it('displays API error when unauthorized to fetch bookings', async () => {
    vi.mocked(services.fetchAllBookings).mockRejectedValue(
      new Error('Forbidden: Admin access required')
    );

    render(
      <AdminDashboard
        events={mockEvents}
        eventsLoading={false}
        onEventsChanged={vi.fn()}
      />
    );

    expect(
      await screen.findByText('Forbidden: Admin access required')
    ).toBeInTheDocument();
  });
});
