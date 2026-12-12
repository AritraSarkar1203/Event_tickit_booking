import { useCallback, useEffect, useState } from 'react';
import { extractErrorMessage, tokenStorage } from './api/client';
import { fetchEvents, fetchMyBookings, getMe, logoutUser } from './api/services';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { BookingSection } from './components/BookingSection';
import { EventsSection } from './components/EventsSection';
import { Header } from './components/Header';
import { MyBookingsSection } from './components/MyBookingsSection';
import type { AuthResponse, BookingItem, EventItem, User } from './types';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<'events' | 'admin'>('events');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  const loadEvents = useCallback(async (search: string) => {
    setEventsLoading(true);
    setEventsError(null);
    try {
      const data = await fetchEvents({
        search: search.trim() || undefined,
        limit: 50,
      });
      setEvents(data.events);
      setSelectedEvent((prev) => {
        if (!prev) return null;
        return data.events.find((e) => e.id === prev.id) ?? null;
      });
    } catch (err) {
      setEventsError(extractErrorMessage(err));
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadBookings = useCallback(async () => {
    if (!tokenStorage.getAccessToken()) {
      setBookings([]);
      return;
    }
    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const data = await fetchMyBookings();
      setBookings(data);
    } catch (err) {
      setBookingsError(extractErrorMessage(err));
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      if (!tokenStorage.getAccessToken()) return;
      try {
        const currentUser = await getMe();
        setUser(currentUser);
      } catch {
        tokenStorage.clear();
        setUser(null);
      }
    };
    restoreSession();
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      setUser(null);
      setBookings([]);
      setNotice('Your session has expired. Please log in again.');
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEvents(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery, loadEvents]);

  useEffect(() => {
    if (user) {
      loadBookings();
    } else {
      setBookings([]);
    }
  }, [user, loadBookings]);

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (auth: AuthResponse) => {
    tokenStorage.setTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
    setNotice(null);
  };

  const handleLogout = async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await logoutUser(refreshToken);
      }
    } catch {
      // Ignore logout API errors and clear local session
    } finally {
      tokenStorage.clear();
      setUser(null);
      setActiveView('events');
      setBookings([]);
    }
  };

  const handleBookingOrCancelSuccess = () => {
    loadEvents(searchQuery);
    loadBookings();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        user={user}
        activeView={activeView}
        onChangeView={(view) => {
          if (view === 'admin' && user?.role !== 'ADMIN') return;
          setActiveView(view);
        }}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {notice && (
          <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="font-medium text-amber-900 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeView === 'admin' && user?.role === 'ADMIN' ? (
          <AdminDashboard
            events={events}
            eventsLoading={eventsLoading}
            onEventsChanged={() => loadEvents(searchQuery)}
          />
        ) : (
          <>
            <EventsSection
              events={events}
              loading={eventsLoading}
              error={eventsError}
              searchQuery={searchQuery}
              selectedEventId={selectedEvent?.id ?? null}
              onSearchChange={setSearchQuery}
              onSelectEvent={setSelectedEvent}
              onRetry={() => loadEvents(searchQuery)}
            />

            <BookingSection
              selectedEvent={selectedEvent}
              user={user}
              onRequireAuth={() => handleOpenAuth('login')}
              onBookingSuccess={handleBookingOrCancelSuccess}
            />

            <MyBookingsSection
              user={user}
              bookings={bookings}
              loading={bookingsLoading}
              error={bookingsError}
              onRequireAuth={() => handleOpenAuth('login')}
              onRefreshBookings={handleBookingOrCancelSuccess}
            />
          </>
        )}
      </main>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}

export default App;
