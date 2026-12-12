import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BookingSection } from './components/BookingSection';
import { EventsSection } from './components/EventsSection';
import { MyBookingsSection } from './components/MyBookingsSection';
import type { BookingItem, EventItem, User } from './types';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

const mockEvents: EventItem[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    eventCode: 'TECH-1',
    name: 'Tech Summit',
    venue: 'Hall A',
    category: 'Technology',
    eventDate: futureDate,
    ticketPrice: 50,
    totalCapacity: 100,
    availableSeats: 5,
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    eventCode: 'SOLD-1',
    name: 'Sold Out Gala',
    venue: 'Hall B',
    category: 'Music',
    eventDate: futureDate,
    ticketPrice: 100,
    totalCapacity: 50,
    availableSeats: 0,
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    eventCode: 'PAST-1',
    name: 'Past Meetup',
    venue: 'Hall C',
    category: 'Community',
    eventDate: pastDate,
    ticketPrice: 20,
    totalCapacity: 30,
    availableSeats: 10,
  },
];

const mockUser: User = {
  id: 'user-1',
  name: 'Jane Doe',
  email: 'jane@example.com',
  role: 'USER',
};

describe('EventPass Frontend Components', () => {
  it('renders events and disables sold-out and past events', () => {
    render(
      <EventsSection
        events={mockEvents}
        loading={false}
        error={null}
        searchQuery=""
        selectedEventId={null}
        onSearchChange={vi.fn()}
        onSelectEvent={vi.fn()}
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Select' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Sold Out' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ended' })).toBeDisabled();
  });

  it('calculates total price dynamically and validates quantity', () => {
    render(
      <BookingSection
        selectedEvent={mockEvents[0]}
        user={mockUser}
        onRequireAuth={vi.fn()}
        onBookingSuccess={vi.fn()}
      />
    );

    const qtyInput = screen.getByLabelText('Quantity');
    fireEvent.change(qtyInput, { target: { value: '2' } });
    expect(screen.getByText('$100.00')).toBeInTheDocument();

    fireEvent.change(qtyInput, { target: { value: '10' } });
    expect(screen.getByText(/Enter a whole number between 1 and 5/i)).toBeInTheDocument();
  });

  it('prompts login when unauthenticated user clicks book', () => {
    const onRequireAuth = vi.fn();
    render(
      <BookingSection
        selectedEvent={mockEvents[0]}
        user={null}
        onRequireAuth={onRequireAuth}
        onBookingSuccess={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Login to Book' }));
    expect(onRequireAuth).toHaveBeenCalledTimes(1);
  });

  it('renders user bookings with cancel button for confirmed future events', () => {
    const bookings: BookingItem[] = [
      {
        id: 'booking-1',
        userId: 'user-1',
        eventId: mockEvents[0].id,
        quantity: 2,
        totalPrice: 100,
        status: 'CONFIRMED',
        createdAt: new Date().toISOString(),
        event: {
          id: mockEvents[0].id,
          eventCode: mockEvents[0].eventCode,
          name: mockEvents[0].name,
          venue: mockEvents[0].venue,
          category: mockEvents[0].category,
          eventDate: futureDate,
          ticketPrice: 50,
        },
      },
    ];

    render(
      <MyBookingsSection
        user={mockUser}
        bookings={bookings}
        loading={false}
        error={null}
        onRequireAuth={vi.fn()}
        onRefreshBookings={vi.fn()}
      />
    );

    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel Booking' })).toBeEnabled();
  });

  it('renders user bookings with flat backend response shape without crashing', () => {
    const bookings: BookingItem[] = [
      {
        id: 'booking-2',
        eventId: mockEvents[0].id,
        eventName: 'Tech Summit',
        venue: 'Hall A',
        eventDate: futureDate,
        quantity: 1,
        totalPrice: '50',
        bookingDate: new Date().toISOString(),
        status: 'CONFIRMED',
      },
    ];

    render(
      <MyBookingsSection
        user={mockUser}
        bookings={bookings}
        loading={false}
        error={null}
        onRequireAuth={vi.fn()}
        onRefreshBookings={vi.fn()}
      />
    );

    expect(screen.getByText('Tech Summit')).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel Booking' })).toBeEnabled();
  });
});
