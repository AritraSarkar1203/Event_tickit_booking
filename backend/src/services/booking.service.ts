import { BookingStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

export async function bookTickets(userId: string, eventId: string, quantity: number) {
  return prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw AppError.notFound('Event not found');
    }

    if (event.eventDate <= new Date()) {
      throw AppError.badRequest('Cannot book tickets for past events');
    }

    if (event.availableSeats < quantity) {
      throw AppError.badRequest('Not enough available seats');
    }

    await tx.event.update({
      where: { id: eventId },
      data: {
        availableSeats: {
          decrement: quantity,
        },
      },
    });

    const totalPrice = new Prisma.Decimal(event.ticketPrice).mul(quantity);

    return tx.booking.create({
      data: {
        userId,
        eventId,
        quantity,
        totalPrice,
        status: BookingStatus.CONFIRMED,
      },
    });
  });
}

export async function getMyBookings(userId: string) {
  const bookings = await prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { createdAt: 'desc' },
  });

  return bookings.map((booking) => ({
    id: booking.id,
    eventId: booking.eventId,
    eventName: booking.event?.name ?? 'Unknown Event',
    venue: booking.event?.venue ?? 'Unknown Venue',
    eventDate: booking.event?.eventDate ?? null,
    quantity: booking.quantity,
    totalPrice: booking.totalPrice.toString(),
    bookingDate: booking.createdAt,
    status: booking.status,
  }));
}

export async function getAllBookings() {
  const bookings = await prisma.booking.findMany({
    include: {
      event: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return bookings.map((booking) => ({
    id: booking.id,
    userId: booking.userId,
    user: booking.user,
    eventId: booking.eventId,
    eventName: booking.event?.name ?? 'Unknown Event',
    venue: booking.event?.venue ?? 'Unknown Venue',
    eventDate: booking.event?.eventDate ?? null,
    quantity: booking.quantity,
    totalPrice: booking.totalPrice.toString(),
    bookingDate: booking.createdAt,
    status: booking.status,
  }));
}

export async function cancelBooking(userId: string, bookingId: string) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });

    if (!booking) {
      throw AppError.notFound('Booking not found');
    }

    if (booking.userId !== userId) {
      throw AppError.forbidden('You can only cancel your own bookings');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw AppError.badRequest('Booking is already cancelled');
    }

    if (booking.event && booking.event.eventDate <= new Date()) {
      throw AppError.badRequest('Cannot cancel booking after the event has started');
    }

    await tx.event.update({
      where: { id: booking.eventId },
      data: {
        availableSeats: {
          increment: booking.quantity,
        },
      },
    });

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        status: BookingStatus.CANCELLED,
      },
    });
  });
}
