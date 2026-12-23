-- Per-wholesaler Tally server URL.
-- NULL means use the default http://localhost:9000 (works in dev, fails in production).
-- In production the wholesaler sets this to their ngrok/tunnel URL.
ALTER TABLE tally_settings
    ADD COLUMN IF NOT EXISTS tally_url VARCHAR(200);
