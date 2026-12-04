import type { Prisma } from '../generated/prisma/client.js';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function toPublicOrderProductSnapshot(snapshot: Prisma.JsonValue) {
  const product = asRecord(snapshot);
  if (!product) return null;

  const trip = asRecord(product.tripPackage);
  const flight = asRecord(product.flight);
  const accommodation = asRecord(product.accommodation);
  const activity = asRecord(product.activity);
  return {
    type: product.type,
    title: product.title,
    slug: product.slug,
    description: product.description,
    images: asArray(product.images)
      .map((value) => {
        const image = asRecord(value);
        return image ? { imageUrl: image.imageUrl, altText: image.altText } : null;
      })
      .filter((image) => image !== null),
    destinations: asArray(product.destinations)
      .map((value) => {
        const destination = asRecord(value);
        return destination ? { name: destination.name, slug: destination.slug } : null;
      })
      .filter((destination) => destination !== null),
    tripPackage: trip
      ? {
          durationDays: trip.durationDays,
          includedServices: trip.includedServices,
          excludedServices: trip.excludedServices,
          itinerary: asArray(trip.itinerary)
            .map((value) => {
              const day = asRecord(value);
              return day
                ? {
                    dayNumber: day.dayNumber,
                    title: day.title,
                    description: day.description,
                  }
                : null;
            })
            .filter((day) => day !== null),
          components: asArray(trip.components)
            .map((value) => {
              const component = asRecord(value);
              return component
                ? {
                    componentType: component.componentType,
                    title: component.title,
                    description: component.description,
                    position: component.position,
                    quantity: component.quantity,
                    isIncluded: component.isIncluded,
                    sellingAmount: component.sellingAmount,
                    sellingCurrencyCode: component.sellingCurrencyCode,
                  }
                : null;
            })
            .filter((component) => component !== null),
        }
      : null,
    flight: flight
      ? {
          airline: flight.airline,
          flightNumber: flight.flightNumber,
          originCode: flight.originCode,
          destinationCode: flight.destinationCode,
          departureAt: flight.departureAt,
          arrivalAt: flight.arrivalAt,
          durationMinutes: flight.durationMinutes,
          cabinClass: flight.cabinClass,
          baggageInformation: flight.baggageInformation,
        }
      : null,
    accommodation: accommodation
      ? {
          propertyName: accommodation.propertyName,
          lodgingType: accommodation.lodgingType,
          starRating: accommodation.starRating,
          guestCapacity: accommodation.guestCapacity,
          checkInTime: accommodation.checkInTime,
          checkOutTime: accommodation.checkOutTime,
          amenities: accommodation.amenities,
        }
      : null,
    activity: activity
      ? {
          activityType: activity.activityType,
          durationMinutes: activity.durationMinutes,
          meetingLocation: activity.meetingLocation,
          includedServices: activity.includedServices,
          excludedServices: activity.excludedServices,
        }
      : null,
  };
}
