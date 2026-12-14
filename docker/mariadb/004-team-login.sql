ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS login_username VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD COLUMN IF NOT EXISTS password_hash VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
    ADD UNIQUE INDEX IF NOT EXISTS teams_login_username (login_username);

CREATE TABLE IF NOT EXISTS team_sessions (
    token_hash BINARY(32) NOT NULL,
    team_id INT UNSIGNED NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    PRIMARY KEY (token_hash),
    KEY team_sessions_expiry (expires_at),
    CONSTRAINT team_sessions_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
) ENGINE=InnoDB;
