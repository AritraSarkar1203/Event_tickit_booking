import type { Request, Response } from 'express';
import { bookTickets, cancelBooking, getAllBookings, getMyBookings } from '../services/booking.service.js';

export async function createBooking(req: Request, res: Response): Promise<void> {
  const { eventId, quantity } = req.body as { eventId: string; quantity: number };
  const booking = await bookTickets(req.user!.userId, eventId, quantity);

  res.status(201).json({
    status: 'success',
    data: { booking },
  });
}

export async function listMyBookings(req: Request, res: Response): Promise<void> {
  const bookings = await getMyBookings(req.user!.userId);

  res.status(200).json({
    status: 'success',
    data: { bookings },
  });
}

export async function listAllBookings(_req: Request, res: Response): Promise<void> {
  const bookings = await getAllBookings();

  res.status(200).json({
    status: 'success',
    data: { bookings },
  });
}

export async function cancelUserBooking(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };
  const booking = await cancelBooking(req.user!.userId, id);

  res.status(200).json({
    status: 'success',
    data: { booking },
  });
}
