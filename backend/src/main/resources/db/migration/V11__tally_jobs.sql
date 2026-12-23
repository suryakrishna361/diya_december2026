ALTER TABLE tally_settings
    ADD COLUMN IF NOT EXISTS bridge_token UUID;

CREATE TABLE IF NOT EXISTS tally_jobs (
    id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    wholesaler_id UUID        NOT NULL,
    job_type      VARCHAR(50) NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    result_data   TEXT,
    error_message TEXT,
    created_at    TIMESTAMP   NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP   NOT NULL DEFAULT NOW(),
    expires_at    TIMESTAMP   NOT NULL DEFAULT (NOW() + INTERVAL '2 minutes')
);

CREATE INDEX IF NOT EXISTS idx_tally_job_wholesaler_status
    ON tally_jobs(wholesaler_id, status, created_at);
