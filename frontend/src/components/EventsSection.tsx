import type { EventItem } from '../types';

interface EventsSectionProps {
  events: EventItem[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  selectedEventId: string | null;
  onSearchChange: (value: string) => void;
  onSelectEvent: (event: EventItem) => void;
  onRetry: () => void;
}

export function EventsSection({
  events,
  loading,
  error,
  searchQuery,
  selectedEventId,
  onSearchChange,
  onSelectEvent,
  onRetry,
}: EventsSectionProps) {
  const isPastEvent = (dateStr: string) => new Date(dateStr).getTime() <= Date.now();

  return (
    <section aria-labelledby="events-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="events-heading" className="text-xl font-bold text-slate-900">
            Upcoming Events
          </h2>
          <p className="text-sm text-slate-500">Select an event to book tickets</p>
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by event name or venue..."
            aria-label="Search events"
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="rounded-md bg-red-100 px-3 py-1 font-medium text-red-800 hover:bg-red-200"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 h-4 w-20 rounded bg-slate-200" />
              <div className="mb-2 h-6 w-3/4 rounded bg-slate-200" />
              <div className="mb-4 h-4 w-1/2 rounded bg-slate-200" />
              <div className="h-9 w-full rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-medium text-slate-700">No events found</p>
          <p className="mt-1 text-sm text-slate-500">
            {searchQuery ? 'Try adjusting your search query.' : 'Check back later for upcoming events.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => {
            const past = isPastEvent(event.eventDate);
            const soldOut = event.availableSeats <= 0;
            const disabled = past || soldOut;
            const isSelected = selectedEventId === event.id;

            return (
              <article
                key={event.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-200'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {event.category}
                    </span>
                    {past ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Past Event
                      </span>
                    ) : soldOut ? (
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
                        Sold Out
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-emerald-700">
                        {event.availableSeats} seats left
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-bold text-slate-900">{event.name}</h3>
                  <p className="mt-1 text-sm text-slate-600">{event.venue}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(event.eventDate).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div>
                    <span className="text-xs text-slate-500">Price</span>
                    <p className="text-lg font-bold text-slate-900">
                      ${Number(event.ticketPrice).toFixed(2)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onSelectEvent(event)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                      disabled
                        ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                        : isSelected
                          ? 'bg-indigo-700 text-white'
                          : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {past ? 'Ended' : soldOut ? 'Sold Out' : isSelected ? 'Selected' : 'Select'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
