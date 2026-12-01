ALTER TABLE "OrderItem" ADD COLUMN "supplierCostCurrencyCode" CHAR(3);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_supplier_cost_currency_pair"
  CHECK (("supplierCostAmount" IS NULL) = ("supplierCostCurrencyCode" IS NULL));

CREATE OR REPLACE FUNCTION prevent_order_item_snapshot_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' OR ROW(
    NEW."productType",
    NEW."productTitleSnapshot",
    NEW."productSnapshot",
    NEW."quantity",
    NEW."unitPriceAmount",
    NEW."supplierCostAmount",
    NEW."supplierCostCurrencyCode",
    NEW."currencyCode",
    NEW."lineTotalAmount"
  ) IS DISTINCT FROM ROW(
    OLD."productType",
    OLD."productTitleSnapshot",
    OLD."productSnapshot",
    OLD."quantity",
    OLD."unitPriceAmount",
    OLD."supplierCostAmount",
    OLD."supplierCostCurrencyCode",
    OLD."currencyCode",
    OLD."lineTotalAmount"
  ) THEN
    RAISE EXCEPTION 'Purchased order item snapshots are immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;
