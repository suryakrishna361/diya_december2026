-- Tally sometimes stores HSN codes longer than 8 chars; expand to avoid import failures
ALTER TABLE products ALTER COLUMN hsn_code TYPE VARCHAR(20);
