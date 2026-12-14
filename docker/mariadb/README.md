# MariaDB for RiderPanel

Run Compose from the directory containing `package.json`. To start MariaDB for terminal development, run `docker compose up -d --wait mariadb`.

| Connection        | Value                                                 |
| ----------------- | ----------------------------------------------------- |
| Host and port     | the configured MariaDB host and port                                      |
| Database and user | the configured database and user                                         |
| Password          | `MARIADB_PASSWORD`, defaulting to the configured password |

The default password is for local development. To use a generated password on a new database, create `docker/.env` before the first startup.

```sh
if [ ! -f docker/.env ]; then
  (umask 077; printf 'MARIADB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > docker/.env)
fi
```

Set `MARIADB_PORT` in `docker/.env` to change the host port. The Compose web service uses the configured MariaDB host and port and the same database password. When running Next.js from the terminal, set the matching password and any custom host port in `.env.local`.

## Update an existing database

Starting the full Compose stack runs the rider color, team login, and weekly schedule migrations before the web app starts. If you run Next.js from the terminal with an existing database volume, run `docker compose run --rm migrate` after starting MariaDB.

MariaDB runs the numbered SQL files when it initializes the database volume. If the database was already initialized with `001-teams.sql`, apply the schema update with this command.

```sh
docker compose exec -T mariadb sh -ec \
  'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb --user="$MARIADB_USER" --database="$MARIADB_DATABASE"' \
  < docker/mariadb/002-team-state.sql
```

`docker compose down` stops the database and preserves the volume. The database keeps its original password until you change it in MariaDB.

See the [main README](../../README.md) for web app startup and browser rotation import.
