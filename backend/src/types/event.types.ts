export interface EventDto {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDate: Date;
  ticketPrice: number;
  totalCapacity: number;
  availableSeats: number;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedEventsDto {
  events: EventDto[];
  pagination: PaginationMeta;
}
