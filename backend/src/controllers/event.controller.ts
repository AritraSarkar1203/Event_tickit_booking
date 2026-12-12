import type { Request, Response } from 'express';
import { eventService } from '../services/event.service.js';
import { AppError } from '../utils/AppError.js';
import type {
  AddSeatsInput,
  CreateEventInput,
  ListEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator.js';

export async function createEvent(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw AppError.unauthorized();
  }
  const event = await eventService.createEvent(req.body as CreateEventInput, req.user.userId);
  res.status(201).json({
    success: true,
    data: { event },
  });
}

export async function listEvents(req: Request, res: Response): Promise<void> {
  const result = await eventService.listUpcomingEvents(req.query as unknown as ListEventsQuery);
  res.status(200).json({
    success: true,
    data: result,
  });
}

export async function getEvent(req: Request, res: Response): Promise<void> {
  const event = await eventService.getEventById(req.params.id as string);
  res.status(200).json({
    success: true,
    data: { event },
  });
}

export async function updateEvent(req: Request, res: Response): Promise<void> {
  const event = await eventService.updateEvent(
    req.params.id as string,
    req.body as UpdateEventInput
  );
  res.status(200).json({
    success: true,
    data: { event },
  });
}

export async function addSeats(req: Request, res: Response): Promise<void> {
  const { additionalSeats } = req.body as AddSeatsInput;
  const event = await eventService.addSeats(req.params.id as string, additionalSeats);
  res.status(200).json({
    success: true,
    data: { event },
  });
}

export async function deleteEvent(req: Request, res: Response): Promise<void> {
  await eventService.deleteEvent(req.params.id as string);
  res.status(200).json({
    success: true,
    data: { message: 'Event deleted successfully' },
  });
}
