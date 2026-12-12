import { apiClient } from './client';
import type { AuthResponse, BookingItem, EventsListResponse, User } from '../types';

export async function registerUser(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiClient.post<{ data: AuthResponse }>('/auth/register', payload);
  return res.data.data;
}

export async function loginUser(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  const res = await apiClient.post<{ data: AuthResponse }>('/auth/login', payload);
  return res.data.data;
}

export async function logoutUser(refreshToken: string): Promise<void> {
  await apiClient.post('/auth/logout', { refreshToken });
}

export async function getMe(): Promise<User> {
  const res = await apiClient.get<{ data: { user: User } }>('/auth/me');
  return res.data.data.user;
}

export async function fetchEvents(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<EventsListResponse> {
  const res = await apiClient.get<{ data: EventsListResponse }>('/events', { params });
  return res.data.data;
}

export async function createBooking(payload: {
  eventId: string;
  quantity: number;
}): Promise<BookingItem> {
  const res = await apiClient.post<{ data: { booking: BookingItem } }>('/bookings', payload);
  return res.data.data.booking;
}

export async function fetchMyBookings(): Promise<BookingItem[]> {
  const res = await apiClient.get<{ data: { bookings: BookingItem[] } }>('/bookings/me');
  return res.data.data.bookings;
}

export async function cancelBooking(bookingId: string): Promise<BookingItem> {
  const res = await apiClient.post<{ data: { booking: BookingItem } }>(
    `/bookings/${bookingId}/cancel`
  );
  return res.data.data.booking;
}
