CREATE FUNCTION prevent_order_item_snapshot_mutation()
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
    NEW."currencyCode",
    NEW."lineTotalAmount"
  ) IS DISTINCT FROM ROW(
    OLD."productType",
    OLD."productTitleSnapshot",
    OLD."productSnapshot",
    OLD."quantity",
    OLD."unitPriceAmount",
    OLD."supplierCostAmount",
    OLD."currencyCode",
    OLD."lineTotalAmount"
  ) THEN
    RAISE EXCEPTION 'Purchased order item snapshots are immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "OrderItem_snapshot_immutable"
BEFORE UPDATE OR DELETE ON "OrderItem"
FOR EACH ROW
EXECUTE FUNCTION prevent_order_item_snapshot_mutation();
