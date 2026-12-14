# RiderPanel

RiderPanel helps Valhalla teams coordinate rider changes during a team time trial. Choose a team, set the rider order and pull times, and start the timer. The panel shows who is leading, who is up next, and how much time is left. The timer can play a short beep each second from 10 to 1 and a longer signal at the handoff. Race times are shown in Copenhagen time.

MariaDB stores teams, rider rotations, and timer state. Sign in with your team account, then use **Manage riders** to edit the lineup.

Use **Edit time** in the green event panel to set the team’s weekly Thursday start time in Copenhagen time. The app saves the time and uses it for each Thursday’s countdown.

Turn on **Countdown sound** before the event to hear the final ten seconds and a distinct start tone at zero. Each team can have up to eight riders. New riders receive an unused color. Select the square next to a rider’s pull time to change their color. Selecting a color already in use swaps the two riders’ colors.

## Run the app in Docker

Set all five database connection variables in `docker/.env` or `docker/.env.local`. When both files exist, `docker/.env.local` overrides matching values. Use Docker Compose 2.24 or later.

```dotenv
MARIADB_HOST=
MARIADB_PORT=
MARIADB_DATABASE=
MARIADB_USER=
MARIADB_PASSWORD=
```

From the directory containing `package.json`, start the web app.

```sh
cd docker
docker compose up
```

Open [http://localhost:3000](http://localhost:3000/). The Dockerfile runs ESLint and Jest before building the production app. See the [MariaDB guide](docker/mariadb/README.md) for schema setup.

Use `docker compose up -d` to run in the background or `docker compose up --build` to rebuild after changing the source. Stop the web app with `docker compose down`.

## Run the app from the terminal

Use Node.js 24 and npm. Set all five database connection variables in `.env` or `.env.local` next to `package.json`.

```dotenv
MARIADB_HOST=
MARIADB_PORT=
MARIADB_DATABASE=
MARIADB_USER=
MARIADB_PASSWORD=
```

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000/). To run a production build directly from the terminal, use `npm run build && npm start`. Stop any Compose web container before starting the terminal server on the same port.

## Set up a team login

Run the team login command from the directory containing `package.json`.

```sh
npm run team:login
```

Enter the team username and password when prompted. The terminal hides the password as you type. You can also supply the username as an argument with `npm run team:login -- sausage`. To attach a login to a differently named team, supply its name as a second argument, for example `npm run team:login -- sausage "Sausage Racing"`.

When `docker/.env` or `docker/.env.local` exists, the command uses the web service’s database settings from Docker Compose. For a terminal-only installation, it uses `.env` and `.env.local` next to `package.json`. Explicit `MARIADB_HOST` and other `MARIADB_*` environment settings can target a different database. Running the command again for an existing account changes the password and signs out its sessions. Use HTTPS when serving the app outside localhost.

## Import a previous rider rotation

Open RiderPanel with the same browser profile, host, and port you used when you saved the rotation in the browser. Sign in to an empty team and select **Import browser rotation**. The browser keeps its copy.

## Check your changes

```sh
npm run prettier && npm run lint
npm test
```

The Jest tests can run without a database connection.
