CREATE TABLE retailer_notification_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wholesaler_id UUID NOT NULL REFERENCES wholesaler_profiles(id) ON DELETE CASCADE,
    retailer_id UUID NOT NULL REFERENCES retailer_profiles(id) ON DELETE CASCADE,
    payment_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    payment_reminder_days_before INT NOT NULL DEFAULT 3,
    overdue_alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    overdue_alert_days_after INT NOT NULL DEFAULT 1,
    UNIQUE (wholesaler_id, retailer_id)
);
