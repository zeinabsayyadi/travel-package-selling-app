ALTER TYPE "BookingStatus" ADD VALUE 'SUPPLIER_CONTACTED';
ALTER TYPE "BookingStatus" ADD VALUE 'REJECTED';
ALTER TYPE "BookingStatus" ADD VALUE 'FAILED';

CREATE TYPE "BookingEventType" AS ENUM (
    'STATUS_CHANGED',
    'NOTE_ADDED',
    'SUPPLIER_REFERENCE_UPDATED',
    'SUPPLIER_ASSIGNED'
);

ALTER TABLE "Booking"
    ADD COLUMN "orderId" UUID,
    ADD COLUMN "providerId" UUID,
    ADD COLUMN "supplierKey" VARCHAR(37) NOT NULL DEFAULT 'LEGACY',
    ADD COLUMN "supplierReference" VARCHAR(200),
    ADD COLUMN "serviceSnapshot" JSONB,
    ALTER COLUMN "travelerId" DROP NOT NULL,
    ALTER COLUMN "packageId" DROP NOT NULL,
    ALTER COLUMN "quotedTotal" DROP NOT NULL,
    ALTER COLUMN "currencyCode" DROP NOT NULL;

CREATE TABLE "BookingEvent" (
    "id" UUID NOT NULL,
    "bookingId" UUID NOT NULL,
    "actorUserId" UUID,
    "type" "BookingEventType" NOT NULL,
    "previousStatus" "BookingStatus",
    "newStatus" "BookingStatus",
    "note" TEXT,
    "supplierReference" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingEvent_pkey" PRIMARY KEY ("id")
);

INSERT INTO "BookingEvent" (
    "id",
    "bookingId",
    "type",
    "previousStatus",
    "newStatus",
    "note"
)
SELECT
    gen_random_uuid(),
    "id",
    'STATUS_CHANGED'::"BookingEventType",
    "status",
    CASE "fulfillmentStatus"::text
        WHEN 'CONFIRMED' THEN 'CONFIRMED'::"BookingStatus"
        WHEN 'FAILED' THEN 'FAILED'::"BookingStatus"
        WHEN 'CANCELLED' THEN 'CANCELLED'::"BookingStatus"
        WHEN 'COMPLETED' THEN 'COMPLETED'::"BookingStatus"
        ELSE "status"
    END,
    'Legacy lifecycle states preserved during migration: status='
        || "status"::text
        || ', fulfillmentStatus='
        || "fulfillmentStatus"::text
FROM "Booking";

UPDATE "Booking"
SET "status" = CASE "fulfillmentStatus"::text
    WHEN 'CONFIRMED' THEN 'CONFIRMED'::"BookingStatus"
    WHEN 'FAILED' THEN 'FAILED'::"BookingStatus"
    WHEN 'CANCELLED' THEN 'CANCELLED'::"BookingStatus"
    WHEN 'COMPLETED' THEN 'COMPLETED'::"BookingStatus"
    ELSE "status"
END;

UPDATE "Booking" AS booking
SET
    "orderId" = order_item."orderId",
    "userId" = COALESCE(booking."userId", customer_order."userId")
FROM "OrderItem" AS order_item
JOIN "Order" AS customer_order ON customer_order."id" = order_item."orderId"
WHERE booking."orderItemId" = order_item."id";

ALTER TABLE "Booking"
    DROP COLUMN "fulfillmentStatus";

DROP TYPE "FulfillmentStatus";

ALTER TABLE "Booking"
    DROP CONSTRAINT "Booking_orderItemId_fkey";

DROP INDEX "Booking_orderItemId_key";

CREATE UNIQUE INDEX "Booking_orderItemId_supplierKey_key"
    ON "Booking"("orderItemId", "supplierKey");
CREATE INDEX "Booking_userId_status_createdAt_idx"
    ON "Booking"("userId", "status", "createdAt");
CREATE INDEX "Booking_orderId_status_createdAt_idx"
    ON "Booking"("orderId", "status", "createdAt");
CREATE INDEX "Booking_providerId_status_createdAt_idx"
    ON "Booking"("providerId", "status", "createdAt");
CREATE INDEX "BookingEvent_bookingId_createdAt_idx"
    ON "BookingEvent"("bookingId", "createdAt");
CREATE INDEX "BookingEvent_actorUserId_createdAt_idx"
    ON "BookingEvent"("actorUserId", "createdAt");
CREATE UNIQUE INDEX "OrderItem_id_orderId_key"
    ON "OrderItem"("id", "orderId");

ALTER TABLE "Booking"
    ADD CONSTRAINT "Booking_orderId_fkey"
        FOREIGN KEY ("orderId") REFERENCES "Order"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "Booking_providerId_fkey"
        FOREIGN KEY ("providerId") REFERENCES "Provider"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "Booking_orderItemId_orderId_fkey"
        FOREIGN KEY ("orderItemId", "orderId") REFERENCES "OrderItem"("id", "orderId")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "Booking_orderItem_order_pair_check"
        CHECK (("orderItemId" IS NULL) = ("orderId" IS NULL));

ALTER TABLE "BookingEvent"
    ADD CONSTRAINT "BookingEvent_bookingId_fkey"
        FOREIGN KEY ("bookingId") REFERENCES "Booking"("id")
        ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT "BookingEvent_actorUserId_fkey"
        FOREIGN KEY ("actorUserId") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
