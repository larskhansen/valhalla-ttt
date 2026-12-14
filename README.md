# RiderPanel

RiderPanel helps Valhalla teams coordinate rider changes during a team time trial. Choose a team, set the rider order and pull times, and start the timer. The panel shows who is leading, who is up next, and how much time is left. The timer can play a short beep each second from 10 to 1 and a longer signal at the handoff. Race times are shown in Copenhagen time.

MariaDB stores teams, rider rotations, and timer state. Sign in with your team account, then use **Manage riders** to edit the lineup.

Use **Edit time** in the green event panel to set the team’s weekly Thursday start time in Copenhagen time. The app saves the time and uses it for each Thursday’s countdown.

Turn on **Countdown sound** before the event to hear the final ten seconds and a distinct start tone at zero. Each team can have up to eight riders. New riders receive an unused color. Select the square next to a rider’s pull time to change their color. Selecting a color already in use swaps the two riders’ colors.

## Run the app in Docker

From the directory containing `package.json`, start the entire stack with Docker Compose.

```sh
docker compose up
```

Open [http://localhost:3000](http://localhost:3000/). Compose builds the web image with ESLint and Jest, then starts the web app once MariaDB is healthy. MariaDB stores team data in a persistent volume.

Use `docker compose up -d` to run in the background or `docker compose up --build` to rebuild after changing the source. Stop the stack with `docker compose down`.

The default database credentials are for local development. Both published ports bind to localhost. If you already configured a password in `docker/.env`, Compose uses it for both services. See the [MariaDB guide](docker/mariadb/README.md) for credentials and schema updates.

## Run the app from the terminal

Use Node.js 24 and npm. Start only the database with Compose.

```sh
docker compose up -d --wait mariadb
npm ci
```

Set `MARIADB_PASSWORD` in `.env.local` to the password used by Compose. If you use the default Compose configuration, add this line.

```dotenv
MARIADB_PASSWORD=
```

Next.js connects to the configured MariaDB host and port by default. If you changed the published database port, set the same `MARIADB_PORT` in `.env.local`.

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000/). To run a production build directly from the terminal, use `npm run build && npm start`. Stop any Compose web container before starting the terminal server on the same port.

## Set up a team login

Team accounts are provisioned from the terminal. Start MariaDB and run the migrations before setting a password. Run the following in Bash or Zsh, then enter the password when prompted.

```sh
docker compose up -d --wait mariadb
docker compose run --rm migrate
printf 'Team password: '
IFS= read -rs RIDER_PANEL_PASSWORD
printf '\n'
printf '%s' "$RIDER_PANEL_PASSWORD" | npm run team:login -- sausage
unset RIDER_PANEL_PASSWORD
```

The username is the default team name. To attach a login to a differently named team, pass its existing name as a second argument, for example `npm run team:login -- sausage "Sausage Racing"`. The command uses the MariaDB settings in `.env.local` or the local defaults. Running it again for an existing account changes the password and signs out its sessions. Use HTTPS when serving the app outside localhost.

## Import a previous rider rotation

Open RiderPanel with the same browser profile, host, and port you used when you saved the rotation in the browser. Sign in to an empty team and select **Import browser rotation**. The browser keeps its copy.

## Check your changes

```sh
npm run prettier && npm run lint
npm test
```

The Jest tests can run without a database connection.
