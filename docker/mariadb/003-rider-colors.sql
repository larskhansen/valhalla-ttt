ALTER TABLE team_riders
    ADD COLUMN IF NOT EXISTS rider_color VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD UNIQUE INDEX IF NOT EXISTS team_riders_color (team_id, rider_color);
