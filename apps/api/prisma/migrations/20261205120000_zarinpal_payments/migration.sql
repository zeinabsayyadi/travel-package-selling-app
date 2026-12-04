ALTER TABLE "Payment"
ADD COLUMN "failureCode" VARCHAR(50),
ADD COLUMN "providerAmount" BIGINT,
ADD COLUMN "providerAuthority" VARCHAR(200),
ADD COLUMN "providerCurrencyCode" CHAR(3);

CREATE UNIQUE INDEX "Payment_provider_providerRef_key"
ON "Payment"("provider", "providerRef");

CREATE UNIQUE INDEX "Payment_provider_providerAuthority_key"
ON "Payment"("provider", "providerAuthority");
