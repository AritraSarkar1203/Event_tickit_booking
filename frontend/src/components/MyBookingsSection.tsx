import { useState } from 'react';
import { extractErrorMessage } from '../api/client';
import { cancelBooking } from '../api/services';
import type { BookingItem, User } from '../types';

interface MyBookingsSectionProps {
  user: User | null;
  bookings: BookingItem[];
  loading: boolean;
  error: string | null;
  onRequireAuth: () => void;
  onRefreshBookings: () => void;
}

export function MyBookingsSection({
  user,
  bookings,
  loading,
  error,
  onRequireAuth,
  onRefreshBookings,
}: MyBookingsSectionProps) {
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCancel = async (bookingId: string) => {
    setActionError(null);
    setCancellingId(bookingId);
    try {
      await cancelBooking(bookingId);
      onRefreshBookings();
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section aria-labelledby="my-bookings-heading" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="my-bookings-heading" className="text-xl font-bold text-slate-900">
            My Bookings
          </h2>
          <p className="text-sm text-slate-500">View and manage your ticket reservations</p>
        </div>
        {user && (
          <button
            type="button"
            onClick={onRefreshBookings}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        )}
      </div>

      {!user ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">Sign in to view your bookings and manage tickets.</p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Login / Register
          </button>
        </div>
      ) : (
        <>
          {(error || actionError) && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {actionError || error}
            </div>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : bookings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-base font-medium text-slate-700">No bookings yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Your booked tickets will appear here once you reserve an event.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookings.map((booking) => {
                const isConfirmed = booking.status === 'CONFIRMED';
                const eventName = booking.event?.name ?? booking.eventName ?? 'Unknown Event';
                const eventDate = booking.event?.eventDate ?? booking.eventDate ?? null;
                const bookedAt = booking.createdAt ?? booking.bookingDate;
                const isPast = eventDate ? new Date(eventDate).getTime() <= Date.now() : false;
                const canCancel = isConfirmed && !isPast;

                return (
                  <div
                    key={booking.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">{eventName}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isConfirmed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        {booking.quantity} ticket(s) • Total:{' '}
                        <span className="font-semibold text-slate-900">
                          ${Number(booking.totalPrice).toFixed(2)}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        Booked on {bookedAt ? new Date(bookedAt).toLocaleString() : 'Unknown date'}
                      </p>
                    </div>

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                        className="self-start rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 sm:self-center"
                      >
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
