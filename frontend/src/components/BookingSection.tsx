import { useState, type FormEvent } from 'react';
import { extractErrorMessage } from '../api/client';
import { createBooking } from '../api/services';
import type { EventItem, User } from '../types';

interface BookingSectionProps {
  selectedEvent: EventItem | null;
  user: User | null;
  onRequireAuth: () => void;
  onBookingSuccess: () => void;
}

export function BookingSection({
  selectedEvent,
  user,
  onRequireAuth,
  onBookingSuccess,
}: BookingSectionProps) {
  const [quantity, setQuantity] = useState<string>('1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!selectedEvent) {
    return (
      <section
        aria-labelledby="booking-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2 id="booking-heading" className="text-lg font-bold text-slate-900">
          Book Tickets
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Select an upcoming event above to choose your ticket quantity and complete your booking.
        </p>
      </section>
    );
  }

  const parsedQty = Number(quantity);
  const isValidQty =
    Number.isInteger(parsedQty) && parsedQty >= 1 && parsedQty <= selectedEvent.availableSeats;
  const totalPrice =
    Number.isFinite(parsedQty) && parsedQty > 0
      ? (Number(selectedEvent.ticketPrice) * parsedQty).toFixed(2)
      : '0.00';

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!user) {
      onRequireAuth();
      return;
    }

    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setError('Please enter a valid whole number of tickets (at least 1).');
      return;
    }

    if (parsedQty > selectedEvent.availableSeats) {
      setError(`Only ${selectedEvent.availableSeats} seat(s) available for this event.`);
      return;
    }

    setLoading(true);
    try {
      await createBooking({ eventId: selectedEvent.id, quantity: parsedQty });
      setSuccess(`Successfully booked ${parsedQty} ticket(s) for ${selectedEvent.name}!`);
      setQuantity('1');
      onBookingSuccess();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-labelledby="booking-heading"
      className="rounded-xl border border-indigo-200 bg-white p-6 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="booking-heading" className="text-lg font-bold text-slate-900">
            Book Tickets
          </h2>
          <p className="text-sm text-slate-600">
            {selectedEvent.name} • {selectedEvent.venue}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          {selectedEvent.availableSeats} seats available
        </span>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <form onSubmit={handleBook} className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="w-full sm:w-40">
          <label htmlFor="ticket-qty" className="mb-1 block text-sm font-medium text-slate-700">
            Quantity
          </label>
          <input
            id="ticket-qty"
            type="number"
            min={1}
            max={selectedEvent.availableSeats}
            step={1}
            value={quantity}
            onChange={(e) => {
              setQuantity(e.target.value);
              setError(null);
              setSuccess(null);
            }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>

        <div className="flex-1 rounded-lg bg-slate-50 px-4 py-2.5">
          <span className="block text-xs text-slate-500">Total Price</span>
          <span className="text-xl font-bold text-slate-900">${totalPrice}</span>
        </div>

        <button
          type="submit"
          disabled={loading || selectedEvent.availableSeats <= 0}
          className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Booking...' : user ? 'Book Tickets' : 'Login to Book'}
        </button>
      </form>

      {!isValidQty && quantity !== '' && (
        <p className="mt-2 text-xs text-amber-600">
          Enter a whole number between 1 and {selectedEvent.availableSeats}.
        </p>
      )}
    </section>
  );
}
