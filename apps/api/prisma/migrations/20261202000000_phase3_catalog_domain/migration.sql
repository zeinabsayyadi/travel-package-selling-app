-- CreateEnum
CREATE TYPE "ProviderType" AS ENUM ('AIRLINE', 'HOTEL', 'ACCOMMODATION', 'TOUR_OPERATOR', 'ATTRACTION', 'TRANSPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "DestinationType" AS ENUM ('COUNTRY', 'REGION', 'CITY', 'OTHER');

-- DropIndex
DROP INDEX "Product_providerId_slug_key";

-- AlterTable
ALTER TABLE "AccommodationDetails" ADD COLUMN     "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "checkInTime" VARCHAR(20),
ADD COLUMN     "checkOutTime" VARCHAR(20),
ADD COLUMN     "guestCapacity" INTEGER;

-- AlterTable
ALTER TABLE "ActivityDetails" ADD COLUMN     "excludedServices" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "includedServices" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "meetingLocation" TEXT;

-- AlterTable
ALTER TABLE "Destination" ADD COLUMN     "archivedAt" TIMESTAMPTZ(3),
ADD COLUMN     "countryCode" CHAR(2),
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "parentId" UUID,
ADD COLUMN     "type" "DestinationType" NOT NULL DEFAULT 'CITY';

-- AlterTable
ALTER TABLE "FlightDetails" ADD COLUMN     "arrivalAt" TIMESTAMPTZ(3),
ADD COLUMN     "baggageInformation" TEXT,
ADD COLUMN     "departureAt" TIMESTAMPTZ(3),
ADD COLUMN     "durationMinutes" INTEGER,
ADD COLUMN     "flightNumber" VARCHAR(24);

-- AlterTable
ALTER TABLE "PackageComponent" ADD COLUMN     "administrativeNotes" TEXT,
ADD COLUMN     "isIncluded" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "itineraryDayId" UUID,
ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Provider" ADD COLUMN     "address" TEXT,
ADD COLUMN     "administrativeNotes" TEXT,
ADD COLUMN     "archivedAt" TIMESTAMPTZ(3),
ADD COLUMN     "contactEmail" VARCHAR(254),
ADD COLUMN     "contactName" VARCHAR(160),
ADD COLUMN     "contactPhone" VARCHAR(32),
ADD COLUMN     "type" "ProviderType" NOT NULL DEFAULT 'OTHER';

-- AlterTable
ALTER TABLE "TravelPackage" ADD COLUMN     "excludedServices" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "includedServices" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "ProductDestination" (
    "productId" UUID NOT NULL,
    "destinationId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProductDestination_pkey" PRIMARY KEY ("productId","destinationId")
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "altText" VARCHAR(240) NOT NULL,
    "caption" VARCHAR(300),
    "position" INTEGER NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DestinationImage" (
    "id" UUID NOT NULL,
    "destinationId" UUID NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "altText" VARCHAR(240) NOT NULL,
    "caption" VARCHAR(300),
    "position" INTEGER NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DestinationImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductDestination_destinationId_productId_idx" ON "ProductDestination"("destinationId", "productId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductDestination_productId_position_key" ON "ProductDestination"("productId", "position");

-- CreateIndex
CREATE INDEX "ProductImage_productId_isPrimary_idx" ON "ProductImage"("productId", "isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_productId_position_key" ON "ProductImage"("productId", "position");

-- CreateIndex
CREATE INDEX "DestinationImage_destinationId_isPrimary_idx" ON "DestinationImage"("destinationId", "isPrimary");

-- CreateIndex
CREATE UNIQUE INDEX "DestinationImage_destinationId_position_key" ON "DestinationImage"("destinationId", "position");

-- CreateIndex
CREATE INDEX "Destination_parentId_isActive_idx" ON "Destination"("parentId", "isActive");

-- CreateIndex
CREATE INDEX "Destination_countryCode_type_isActive_idx" ON "Destination"("countryCode", "type", "isActive");

-- CreateIndex
CREATE INDEX "Destination_isActive_isFeatured_createdAt_idx" ON "Destination"("isActive", "isFeatured", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ItineraryDay_id_packageId_key" ON "ItineraryDay"("id", "packageId");

-- CreateIndex
CREATE INDEX "Product_sellingCurrencyCode_sellingPriceAmount_status_idx" ON "Product"("sellingCurrencyCode", "sellingPriceAmount", "status");
CREATE INDEX "Product_status_isFeatured_createdAt_idx" ON "Product"("status", "isFeatured", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Product_slug_key" ON "Product"("slug");

-- AddForeignKey
ALTER TABLE "Destination" ADD CONSTRAINT "Destination_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Destination"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_itineraryDayId_packageId_fkey" FOREIGN KEY ("itineraryDayId", "packageId") REFERENCES "ItineraryDay"("id", "packageId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductDestination" ADD CONSTRAINT "ProductDestination_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductDestination" ADD CONSTRAINT "ProductDestination_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Destination"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DestinationImage" ADD CONSTRAINT "DestinationImage_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Destination"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Preserve the existing component price meaning when introducing explicit inclusion semantics.
UPDATE "PackageComponent" SET "isIncluded" = ("sellingAmount" = 0);

-- One primary image per parent; partial indexes allow any number of non-primary images.
CREATE UNIQUE INDEX "ProductImage_one_primary_idx" ON "ProductImage"("productId") WHERE "isPrimary";
CREATE UNIQUE INDEX "DestinationImage_one_primary_idx" ON "DestinationImage"("destinationId") WHERE "isPrimary";

-- Keep content ordering, hierarchy, and monetary values valid below the API layer too.
ALTER TABLE "Destination" ADD CONSTRAINT "Destination_parent_not_self_check"
  CHECK ("parentId" IS NULL OR "parentId" <> "id");
ALTER TABLE "Destination" ADD CONSTRAINT "Destination_country_code_check"
  CHECK ("countryCode" IS NULL OR btrim("countryCode") ~ '^[A-Z]{2}$');
ALTER TABLE "Destination" ADD CONSTRAINT "Destination_country_type_code_check"
  CHECK ("type" <> 'COUNTRY' OR "countryCode" IS NOT NULL);

ALTER TABLE "Product" ADD CONSTRAINT "Product_selling_price_nonnegative_check"
  CHECK ("sellingPriceAmount" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_supplier_cost_nonnegative_check"
  CHECK ("supplierCostAmount" IS NULL OR "supplierCostAmount" >= 0);
ALTER TABLE "Product" ADD CONSTRAINT "Product_supplier_cost_currency_pair_check"
  CHECK (("supplierCostAmount" IS NULL) = ("supplierCostCurrency" IS NULL));
ALTER TABLE "Product" ADD CONSTRAINT "Product_currency_code_check"
  CHECK (btrim("sellingCurrencyCode") ~ '^[A-Z]{3}$');
ALTER TABLE "Product" ADD CONSTRAINT "Product_supplier_currency_code_check"
  CHECK ("supplierCostCurrency" IS NULL OR btrim("supplierCostCurrency") ~ '^[A-Z]{3}$');

ALTER TABLE "TravelPackage" ADD CONSTRAINT "TravelPackage_duration_positive_check"
  CHECK ("durationDays" > 0);
ALTER TABLE "TravelPackage" ADD CONSTRAINT "TravelPackage_price_nonnegative_check"
  CHECK ("priceAmount" >= 0);
ALTER TABLE "TravelPackage" ADD CONSTRAINT "TravelPackage_currency_code_check"
  CHECK (btrim("currencyCode") ~ '^[A-Z]{3}$');

ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_position_positive_check"
  CHECK ("position" > 0);
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_quantity_positive_check"
  CHECK ("quantity" > 0);
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_selling_amount_valid_check"
  CHECK (("isIncluded" AND "sellingAmount" = 0) OR (NOT "isIncluded" AND "sellingAmount" > 0));
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_supplier_cost_nonnegative_check"
  CHECK ("supplierCostAmount" IS NULL OR "supplierCostAmount" >= 0);
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_supplier_currency_pair_check"
  CHECK (("supplierCostAmount" IS NULL) = ("supplierCurrencyCode" IS NULL));
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_currency_code_check"
  CHECK (btrim("sellingCurrencyCode") ~ '^[A-Z]{3}$');
ALTER TABLE "PackageComponent" ADD CONSTRAINT "PackageComponent_supplier_currency_code_check"
  CHECK ("supplierCurrencyCode" IS NULL OR btrim("supplierCurrencyCode") ~ '^[A-Z]{3}$');

ALTER TABLE "ItineraryDay" ADD CONSTRAINT "ItineraryDay_number_positive_check"
  CHECK ("dayNumber" > 0);
ALTER TABLE "ProductDestination" ADD CONSTRAINT "ProductDestination_position_positive_check"
  CHECK ("position" > 0);
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_position_positive_check"
  CHECK ("position" > 0);
ALTER TABLE "DestinationImage" ADD CONSTRAINT "DestinationImage_position_positive_check"
  CHECK ("position" > 0);

ALTER TABLE "FlightDetails" ADD CONSTRAINT "FlightDetails_airport_codes_check"
  CHECK (btrim("originCode") ~ '^[A-Z]{3}$' AND btrim("destinationCode") ~ '^[A-Z]{3}$' AND "originCode" <> "destinationCode");
ALTER TABLE "FlightDetails" ADD CONSTRAINT "FlightDetails_duration_positive_check"
  CHECK ("durationMinutes" IS NULL OR "durationMinutes" > 0);
ALTER TABLE "FlightDetails" ADD CONSTRAINT "FlightDetails_times_order_check"
  CHECK ("departureAt" IS NULL OR "arrivalAt" IS NULL OR "arrivalAt" > "departureAt");
ALTER TABLE "AccommodationDetails" ADD CONSTRAINT "AccommodationDetails_star_rating_check"
  CHECK ("starRating" IS NULL OR "starRating" BETWEEN 1 AND 5);
ALTER TABLE "AccommodationDetails" ADD CONSTRAINT "AccommodationDetails_guest_capacity_check"
  CHECK ("guestCapacity" IS NULL OR "guestCapacity" > 0);
ALTER TABLE "ActivityDetails" ADD CONSTRAINT "ActivityDetails_duration_positive_check"
  CHECK ("durationMinutes" IS NULL OR "durationMinutes" > 0);
