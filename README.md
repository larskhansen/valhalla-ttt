# RiderPanel

RiderPanel helps Zwift teams coordinate rider changes during a team time trial. Choose a team, set the rider order and pull times, and start the timer. The panel shows who is leading, who is up next, and how much time is left. The timer can play a short beep each second from 10 to 1 and a longer signal at the handoff. Race times are shown in Copenhagen time.

MariaDB stores teams, rider rotations, and timer state. Use **Create team** to add a team, **Team** to switch between teams, and **Manage riders** to edit the lineup.

## Start the database

Run the commands from `riderPanel/www`, the directory containing `package.json`. Initial setup requires Docker with Compose and OpenSSL. Both ways of running the app use the same MariaDB container.

```sh
if [ ! -f docker/.env ]; then
  (umask 077; printf 'MARIADB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > docker/.env)
fi

docker compose --env-file docker/.env -f docker/compose.yaml up -d --wait
```

MariaDB listens on the configured MariaDB host and port on the host by default. The database and user are both named the configured database and user. Compose stores the database in a persistent volume. See the [MariaDB guide](docker/mariadb/README.md) for how to update the schema on an existing volume.

## Run the app in Docker

Build the web image and run it on the same Docker network as the database. The Dockerfile runs ESLint and Jest before building the production app.

```sh
docker build -f docker/Dockerfile -t rider-panel .

docker run --rm --name rider-panel-web \
  --network rider-panel_default \
  -p 127.0.0.1:3000:3000 \
  --env-file docker/.env \
  -e MARIADB_HOST=<database-host> \
  -e MARIADB_PORT=<database-port> \
MARIADB_PASSWORD=
```

Open [http://localhost:3000](http://localhost:3000/). Press `Ctrl+C` to stop the web container.

## Run the app from the terminal

Use Node.js 24 and npm. With the database running in Docker, you can run Next.js on your machine with automatic reloading during development.

```sh
npm ci

if [ ! -f .env.local ]; then
  (umask 077; sed -n '/^MARIADB_PASSWORD=/p; /^MARIADB_PORT=/p' docker/.env > .env.local)
fi

npm run dev
```

If `.env.local` already exists, make sure its `MARIADB_PASSWORD` matches `docker/.env`. If you change the host port in the Docker configuration, set the same `MARIADB_PORT` in both files.

Open [http://localhost:3000](http://localhost:3000/). To run a production build from the terminal, use `npm run build && npm start` instead of `npm run dev`.

Stop the database with `docker compose --env-file docker/.env -f docker/compose.yaml down`. Team data stays in the database volume.

## Import a previous rider rotation

Open RiderPanel with the same browser profile, host, and port you used when you saved the rotation in the browser. The app automatically imports it as **Imported team** and keeps the browser copy.

## Check your changes

```sh
npm run prettier && npm run lint
npm test
```

The Jest tests can run without a database connection.
