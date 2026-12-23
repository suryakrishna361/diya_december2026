-- Inter-state invoices use IGST instead of CGST+SGST.
-- is_inter_state frozen at finalization time so the tax type never changes retroactively.
ALTER TABLE invoice_items
    ADD COLUMN IF NOT EXISTS igst NUMERIC(19, 2) NOT NULL DEFAULT 0;

ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS total_igst     NUMERIC(19, 2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_inter_state BOOLEAN        NOT NULL DEFAULT FALSE;
