export type UserRole = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: string | number;
  totalCapacity: number;
  availableSeats: number;
  createdAt?: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EventsListResponse {
  events: EventItem[];
  pagination: PaginationMeta;
}

export interface CreateEventPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: string;
  ticketPrice: number;
  totalCapacity: number;
}

export type UpdateEventPayload = Partial<CreateEventPayload>;

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface BookingItem {
  id: string;
  userId?: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  eventId: string;
  eventName?: string;
  venue?: string;
  eventDate?: string | null;
  quantity: number;
  totalPrice: string | number;
  status: BookingStatus;
  bookingDate?: string;
  createdAt?: string;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    eventDate: string;
    ticketPrice: string | number;
  };
}
