# MariaDB for RiderPanel

Run the commands from `www`. Create a local password the first time, then start the database.

```sh
if [ ! -f docker/.env ]; then
  (umask 077; printf 'MARIADB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > docker/.env)
fi
docker compose -f docker/compose.yaml up -d --wait
```

| Connection        | Value                               |
| ----------------- | ----------------------------------- |
| Host and port     | the configured MariaDB host and port                    |
| Database and user | the configured database and user                       |
| Password          | `MARIADB_PASSWORD` in `docker/.env` |

Set `MARIADB_PORT` in the same file to change the host port. Use the configured MariaDB host and port from another service in the same Compose project.

MariaDB runs the numbered SQL files when it initializes the database volume. If the database was already initialized with `001-teams.sql`, apply the schema update with this command.

```sh
docker compose -f docker/compose.yaml exec -T mariadb sh -ec \
  'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb --user="$MARIADB_USER" --database="$MARIADB_DATABASE"' \
  < docker/mariadb/002-team-state.sql
```

`docker compose -f docker/compose.yaml down` stops the database and preserves the volume. The database keeps its original password until you change it in MariaDB.

## Web app

Next.js reads the database connection settings from the server environment. For local development, copy the relevant values from the Docker configuration if you do not already have an `.env.local` file.

```sh
if [ ! -f .env.local ]; then
  (umask 077; sed -n '/^MARIADB_PASSWORD=/p; /^MARIADB_PORT=/p' docker/.env > .env.local)
fi
npm run dev
```

If the file already exists, set `MARIADB_PASSWORD` and, if you changed the host port, `MARIADB_PORT`. When the web app runs in Docker on the same network as the database, use `MARIADB_HOST=<database-host>` and `MARIADB_PORT=<database-port>`.

Open the app with the same browser profile, host, and port you used to save the previous rotation. The app automatically imports it as **Imported team**, including the rider order, pull times, active riders, timer state, and next race time. The browser keeps a copy and ties retries to the same team. You can then create teams with **Create team** and switch between them under **Team**.
