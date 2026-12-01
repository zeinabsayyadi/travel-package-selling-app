DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "TravelPackage"
    WHERE trim("currencyCode") = 'IRR' AND mod("priceAmount", 1000) <> 0
  ) OR EXISTS (
    SELECT 1 FROM "Booking"
    WHERE trim("currencyCode") = 'IRR' AND mod("quotedTotal", 1000) <> 0
  ) THEN
    RAISE EXCEPTION 'Legacy IRR amount cannot be converted to whole Toman without rounding';
  END IF;
END;
$$;

UPDATE "TravelPackage"
SET "priceAmount" = "priceAmount" / 1000,
    "currencyCode" = 'TOM'
WHERE trim("currencyCode") = 'IRR';

UPDATE "Booking"
SET "quotedTotal" = "quotedTotal" / 1000,
    "currencyCode" = 'TOM'
WHERE trim("currencyCode") = 'IRR';
