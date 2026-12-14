# MariaDB for RiderPanel

Set the database connection in `docker/.env` or `docker/.env.local`. Use the `MARIADB_*` settings described in the [main README](../../README.md#run-the-app-in-docker).

## Set up the database schema

In phpMyAdmin, select the application database and import the numbered SQL files in order, from `001-teams.sql` through `005-thursday-time.sql`. On an existing RiderPanel database, take a backup and apply only the migrations that are pending.

Use a database administrator account to apply schema changes. The RiderPanel app user needs `SELECT`, `INSERT`, `UPDATE`, and `DELETE` on the application database. Create team accounts separately using the command in the [main README](../../README.md#set-up-a-team-login).
