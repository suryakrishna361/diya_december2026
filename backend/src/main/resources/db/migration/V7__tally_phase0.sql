-- Flyway V7: Tally Phase 0 — foundation tables for Tally sync

-- Per-wholesaler Tally ledger name configuration
CREATE TABLE IF NOT EXISTS tally_settings (
    id UUID PRIMARY KEY,
    wholesaler_id UUID NOT NULL,
    sales_ledger_name VARCHAR(100) NOT NULL DEFAULT 'Sales',
    cash_ledger_name VARCHAR(100) NOT NULL DEFAULT 'Cash',
    upi_ledger_name VARCHAR(100) NOT NULL DEFAULT 'UPI',
    neft_ledger_name VARCHAR(100),
    sundry_debtors_group VARCHAR(100) NOT NULL DEFAULT 'Sundry Debtors',
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    CONSTRAINT fk_tally_settings_wholesaler FOREIGN KEY (wholesaler_id) REFERENCES wholesaler_profiles (id),
    CONSTRAINT uq_tally_settings_wholesaler UNIQUE (wholesaler_id)
);

-- Maps each DIYA product to its exact Tally stock item name
CREATE TABLE IF NOT EXISTS product_tally_mappings (
    id UUID PRIMARY KEY,
    wholesaler_id UUID NOT NULL,
    product_id UUID NOT NULL,
    tally_stock_item_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP,
    CONSTRAINT fk_ptm_wholesaler FOREIGN KEY (wholesaler_id) REFERENCES wholesaler_profiles (id),
    CONSTRAINT fk_ptm_product FOREIGN KEY (product_id) REFERENCES products (id),
    CONSTRAINT uq_ptm_product UNIQUE (product_id)
);

CREATE INDEX IF NOT EXISTS idx_ptm_wholesaler ON product_tally_mappings (wholesaler_id);

-- Maps each DIYA retailer to its exact Tally party ledger name
CREATE TABLE IF NOT EXISTS retailer_tally_mappings (
    id UUID PRIMARY KEY,
    wholesaler_id UUID NOT NULL,
    retailer_id UUID NOT NULL,
    tally_party_name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP,
    CONSTRAINT fk_rtm_wholesaler FOREIGN KEY (wholesaler_id) REFERENCES wholesaler_profiles (id),
    CONSTRAINT fk_rtm_retailer FOREIGN KEY (retailer_id) REFERENCES retailer_profiles (id),
    CONSTRAINT uq_rtm_retailer UNIQUE (retailer_id)
);

CREATE INDEX IF NOT EXISTS idx_rtm_wholesaler ON retailer_tally_mappings (wholesaler_id);
