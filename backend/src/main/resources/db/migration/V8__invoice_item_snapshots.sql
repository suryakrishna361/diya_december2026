-- Snapshot product details onto invoice_items at finalization time.
-- Nullable so existing rows remain valid; new invoices will always have these filled.
ALTER TABLE invoice_items
    ADD COLUMN IF NOT EXISTS product_name_snapshot VARCHAR(255),
    ADD COLUMN IF NOT EXISTS hsn_code_snapshot     VARCHAR(8),
    ADD COLUMN IF NOT EXISTS gst_rate_snapshot     NUMERIC(5, 2),
    ADD COLUMN IF NOT EXISTS selling_unit_snapshot VARCHAR(50);
