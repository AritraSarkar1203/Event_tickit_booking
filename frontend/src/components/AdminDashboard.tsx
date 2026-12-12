import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  createEvent,
  deleteEvent,
  fetchAllBookings,
  updateEvent,
} from '../api/services';
import type { BookingItem, EventItem } from '../types';

interface AdminDashboardProps {
  events: EventItem[];
  eventsLoading: boolean;
  onEventsChanged: () => void;
}

interface EventFormState {
  name: string;
  eventCode: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: string;
  totalCapacity: string;
}

const emptyForm: EventFormState = {
  name: '',
  eventCode: '',
  venue: '',
  category: '',
  eventDate: '',
  ticketPrice: '',
  totalCapacity: '',
};

function toDateTimeLocal(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function AdminDashboard({
  events,
  eventsLoading,
  onEventsChanged,
}: AdminDashboardProps) {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAllBookings = useCallback(async () => {
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const data = await fetchAllBookings();
      setBookings(data);
    } catch (err) {
      setBookingsError(extractErrorMessage(err));
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllBookings();
  }, [loadAllBookings]);

  const totalAvailableSeats = events.reduce((sum, ev) => sum + ev.availableSeats, 0);
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const cancelledBookings = bookings.filter((b) => b.status === 'CANCELLED');
  const totalRevenue = confirmedBookings.reduce(
    (sum, b) => sum + Number(b.totalPrice || 0),
    0
  );

  const handleStartEdit = (event: EventItem) => {
    setEditingEventId(event.id);
    setForm({
      name: event.name,
      eventCode: event.eventCode,
      venue: event.venue,
      category: event.category,
      eventDate: toDateTimeLocal(event.eventDate),
      ticketPrice: String(event.ticketPrice),
      totalCapacity: String(event.totalCapacity),
    });
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  const handleCancelEdit = () => {
    setEditingEventId(null);
    setForm(emptyForm);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const payload = {
        name: form.name.trim(),
        eventCode: form.eventCode.trim().toUpperCase(),
        venue: form.venue.trim(),
        category: form.category.trim(),
        eventDate: new Date(form.eventDate).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        totalCapacity: Number(form.totalCapacity),
      };

      if (editingEventId) {
        await updateEvent(editingEventId, payload);
        setSuccessMessage('Event updated successfully.');
        setEditingEventId(null);
      } else {
        await createEvent(payload);
        setSuccessMessage('Event created successfully.');
      }

      setForm(emptyForm);
      onEventsChanged();
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (eventId: string) => {
    setDeletingId(eventId);
    setSuccessMessage(null);
    setErrorMessage(null);
    try {
      await deleteEvent(eventId);
      setSuccessMessage('Event deleted successfully.');
      if (editingEventId === eventId) {
        handleCancelEdit();
      }
      onEventsChanged();
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Admin Dashboard</h2>
          <p className="text-sm text-slate-500">
            Manage events, monitor seat availability, and view all customer bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onEventsChanged();
            loadAllBookings();
          }}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Refresh Data
        </button>
      </div>

      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Dashboard Summary */}
      <section aria-label="Dashboard Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Events</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{events.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Bookings</p>
          <p className="mt-2 text-3xl font-bold text-slate-900">{bookings.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Available Seats</p>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{totalAvailableSeats}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Booking Stats</p>
          <p className="mt-2 text-sm font-semibold text-slate-900">
            {confirmedBookings.length} Confirmed / {cancelledBookings.length} Cancelled
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Confirmed Revenue: ${totalRevenue.toFixed(2)}
          </p>
        </div>
      </section>

      {/* Event Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900">
          {editingEventId ? 'Edit Event' : 'Add New Event'}
        </h3>

        <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="admin-event-name" className="block text-xs font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Tech Summit 2026"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-code" className="block text-xs font-medium text-slate-700">
              Unique Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              required
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              placeholder="TECH-2026"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-venue" className="block text-xs font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              required
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Convention Center"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-category" className="block text-xs font-medium text-slate-700">
              Category
            </label>
            <input
              id="admin-event-category"
              type="text"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              placeholder="Conference"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-date" className="block text-xs font-medium text-slate-700">
              Event Date
            </label>
            <input
              id="admin-event-date"
              type="datetime-local"
              required
              value={form.eventDate}
              onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-price" className="block text-xs font-medium text-slate-700">
              Ticket Price ($)
            </label>
            <input
              id="admin-event-price"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={form.ticketPrice}
              onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
              placeholder="49.99"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-seats" className="block text-xs font-medium text-slate-700">
              Total Seats
            </label>
            <input
              id="admin-event-seats"
              type="number"
              min="1"
              step="1"
              required
              value={form.totalCapacity}
              onChange={(e) => setForm({ ...form, totalCapacity: e.target.value })}
              placeholder="200"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting
                ? editingEventId
                  ? 'Updating...'
                  : 'Creating...'
                : editingEventId
                  ? 'Update Event'
                  : 'Create Event'}
            </button>
            {editingEventId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="mt-6 overflow-x-auto">
          {eventsLoading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading events...</p>
          ) : events.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No events found.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Venue</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      <div>{event.name}</div>
                      <div className="text-xs text-slate-500">{event.category}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{event.eventCode}</td>
                    <td className="px-4 py-3 text-slate-600">{event.venue}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(event.eventDate).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-slate-900">${Number(event.ticketPrice).toFixed(2)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {event.availableSeats} / {event.totalCapacity}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(event)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === event.id}
                          onClick={() => handleDelete(event.id)}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          {deletingId === event.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Booking Management */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900">All Bookings</h3>

        {bookingsError && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">
            {bookingsError}
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          {bookingsLoading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading bookings...</p>
          ) : bookings.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No bookings recorded yet.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Qty</th>
                  <th className="px-4 py-3">Total Price</th>
                  <th className="px-4 py-3">Booking Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{booking.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {booking.user?.name ?? 'Unknown User'}
                      </div>
                      <div className="text-xs text-slate-500">{booking.user?.email ?? booking.userId}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-900">
                      {booking.eventName ?? booking.event?.name ?? 'Unknown Event'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{booking.quantity}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      ${Number(booking.totalPrice).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {booking.bookingDate
                        ? new Date(booking.bookingDate).toLocaleString()
                        : 'N/A'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          booking.status === 'CONFIRMED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {booking.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
