export type ProductType = 'TRIP_PACKAGE' | 'FLIGHT' | 'ACCOMMODATION' | 'ACTIVITY';

export interface ImageMetadata {
  id: string;
  imageUrl: string;
  altText: string | null;
  caption: string | null;
  position: number;
  isPrimary: boolean;
}

export interface DestinationSummary {
  id: string;
  name: string;
  slug: string;
  type: string;
  countryCode: string | null;
  province: string | null;
}

export interface Destination extends DestinationSummary {
  description: string | null;
  isFeatured: boolean;
  parent: DestinationSummary | null;
  images: ImageMetadata[];
}

export interface PageInfo {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
}

export interface PageResult<T> {
  data: T[];
  pagination: PageInfo;
}

export interface FlightDetails {
  airline: string;
  flightNumber: string | null;
  originCode: string;
  destinationCode: string;
  departureAt: string | null;
  arrivalAt: string | null;
  durationMinutes: number | null;
  cabinClass: string | null;
  baggageInformation: string | null;
}

export interface AccommodationDetails {
  propertyName: string;
  lodgingType: string | null;
  starRating: number | null;
  guestCapacity: number | null;
  checkInTime: string | null;
  checkOutTime: string | null;
  amenities: string[];
}

export interface ActivityDetails {
  activityType: string;
  durationMinutes: number | null;
  meetingLocation: string | null;
  includedServices: string[];
  excludedServices: string[];
}

export interface PackageComponent {
  id: string;
  componentType: string;
  title: string;
  description: string | null;
  position: number;
  quantity: number;
  isIncluded: boolean;
  separatePriceAmount?: string;
  currencyCode?: string;
}

export interface ItineraryDay {
  dayNumber: number;
  title: string;
  description: string | null;
  components: PackageComponent[];
}

export interface TripPackageDetails {
  durationDays: number;
  includedServices: string[];
  excludedServices: string[];
  itinerary: ItineraryDay[];
  unassignedComponents: PackageComponent[];
}

export interface Product {
  id: string;
  type: ProductType;
  title: string;
  slug: string;
  description: string | null;
  priceAmount: string;
  currencyCode: string;
  isFeatured: boolean;
  createdAt: string;
  images: ImageMetadata[];
  destinations: DestinationSummary[];
  flight: FlightDetails | null;
  accommodation: AccommodationDetails | null;
  activity: ActivityDetails | null;
  tripPackage: TripPackageDetails | null;
}

export interface ProductQuery {
  page?: number;
  pageSize?: number;
  search?: string;
  type?: ProductType;
  destinationId?: string;
  minPrice?: string;
  maxPrice?: string;
  currencyCode?: string;
  minDurationDays?: number;
  maxDurationDays?: number;
  sortBy?: 'createdAt' | 'title' | 'price';
  sortOrder?: 'asc' | 'desc';
}
