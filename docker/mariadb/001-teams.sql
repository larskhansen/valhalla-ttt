CREATE TABLE teams (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    next_event_at_utc DATETIME(3) NULL,
    PRIMARY KEY (id),
    KEY teams_name (name),
    CONSTRAINT teams_name_not_empty CHECK (CHAR_LENGTH(TRIM(name)) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE team_riders (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    team_id INT UNSIGNED NOT NULL,
    name VARCHAR(32) NOT NULL,
    pull_seconds SMALLINT UNSIGNED NOT NULL DEFAULT 60,
    rotation_position INT UNSIGNED NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    PRIMARY KEY (id),
    UNIQUE KEY team_riders_rotation (team_id, rotation_position),
    CONSTRAINT team_riders_team FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE CASCADE,
    CONSTRAINT team_riders_name_not_empty CHECK (CHAR_LENGTH(TRIM(name)) > 0),
    CONSTRAINT team_riders_pull_seconds CHECK (pull_seconds BETWEEN 1 AND 599),
    CONSTRAINT team_riders_active CHECK (active IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
