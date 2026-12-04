-- CreateEnum
CREATE TYPE "OrderEventType" AS ENUM ('STATUS_CHANGED', 'NOTE_ADDED', 'CANCELLATION_REQUESTED', 'CANCELLATION_DECIDED');

-- CreateEnum
CREATE TYPE "CancellationRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "OrderEvent" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "actorUserId" UUID,
    "cancellationRequestId" UUID,
    "type" "OrderEventType" NOT NULL,
    "previousStatus" "OrderStatus",
    "newStatus" "OrderStatus",
    "note" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CancellationRequest" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "requesterUserId" UUID NOT NULL,
    "decidedByUserId" UUID,
    "status" "CancellationRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" VARCHAR(1000) NOT NULL,
    "decisionReason" VARCHAR(2000),
    "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMPTZ(3),

    CONSTRAINT "CancellationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrderEvent_orderId_createdAt_idx" ON "OrderEvent"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderEvent_actorUserId_createdAt_idx" ON "OrderEvent"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderEvent_cancellationRequestId_createdAt_idx" ON "OrderEvent"("cancellationRequestId", "createdAt");

-- CreateIndex
CREATE INDEX "CancellationRequest_orderId_requestedAt_idx" ON "CancellationRequest"("orderId", "requestedAt");

-- CreateIndex
CREATE INDEX "CancellationRequest_status_requestedAt_idx" ON "CancellationRequest"("status", "requestedAt");

-- CreateIndex
CREATE INDEX "CancellationRequest_requesterUserId_requestedAt_idx" ON "CancellationRequest"("requesterUserId", "requestedAt");

-- CreateIndex
CREATE INDEX "CancellationRequest_decidedByUserId_decidedAt_idx" ON "CancellationRequest"("decidedByUserId", "decidedAt");

-- CreateIndex
CREATE UNIQUE INDEX "CancellationRequest_one_pending_per_order_idx"
    ON "CancellationRequest"("orderId")
    WHERE "status" = 'PENDING';

-- AddCheckConstraint
ALTER TABLE "CancellationRequest"
    ADD CONSTRAINT "CancellationRequest_decision_state_check"
        CHECK (
            ("status" = 'PENDING'
                AND "decidedByUserId" IS NULL
                AND "decidedAt" IS NULL
                AND "decisionReason" IS NULL)
            OR
            ("status" IN ('APPROVED', 'REJECTED')
                AND "decidedByUserId" IS NOT NULL
                AND "decidedAt" IS NOT NULL
                AND "decisionReason" IS NOT NULL
                AND length(btrim("decisionReason")) > 0)
        ),
    ADD CONSTRAINT "CancellationRequest_reason_not_empty_check"
        CHECK (length(btrim("reason")) > 0);

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_cancellationRequestId_fkey" FOREIGN KEY ("cancellationRequestId") REFERENCES "CancellationRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CancellationRequest" ADD CONSTRAINT "CancellationRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CancellationRequest" ADD CONSTRAINT "CancellationRequest_requesterUserId_fkey" FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CancellationRequest" ADD CONSTRAINT "CancellationRequest_decidedByUserId_fkey" FOREIGN KEY ("decidedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
