-- Order Templates for quick reordering
CREATE TABLE order_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wholesaler_id UUID NOT NULL REFERENCES wholesaler_profiles(id) ON DELETE CASCADE,
    retailer_id UUID NOT NULL REFERENCES retailer_profiles(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500),
    items_json TEXT NOT NULL, -- JSON array: [{"productId":"uuid","quantity":10}]
    usage_count INTEGER DEFAULT 0,
    last_used TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast retrieval
CREATE INDEX idx_order_templates_wholesaler_retailer ON order_templates(wholesaler_id, retailer_id);
CREATE INDEX idx_order_templates_last_used ON order_templates(last_used DESC NULLS LAST);
