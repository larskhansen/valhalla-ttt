# MariaDB til RiderPanel

Kør fra `www`. Opret en lokal adgangskode første gang, og start databasen.

```sh
if [ ! -f docker/.env ]; then
  (umask 077; printf 'MARIADB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > docker/.env)
fi
docker compose -f docker/compose.yaml up -d --wait
```

| Forbindelse | Værdi |
| --- | --- |
| Vært og port | the configured MariaDB host and port |
| Database og bruger | the configured database and user |
| Adgangskode | `MARIADB_PASSWORD` i `docker/.env` |

Porten på værtsmaskinen kan ændres med `MARIADB_PORT` i samme fil. Fra en anden tjeneste i samme Compose-projekt bruges the configured MariaDB host and port.

Nummererede SQL-filer køres, når datavolumenet initialiseres. Hvis databasen allerede var oprettet med `001-teams.sql`, opdateres skemaet ved at køre:

```sh
docker compose -f docker/compose.yaml exec -T mariadb sh -ec \
  'MYSQL_PWD="$MARIADB_PASSWORD" exec mariadb --user="$MARIADB_USER" --database="$MARIADB_DATABASE"' \
  < docker/mariadb/002-team-state.sql
```

`docker compose -f docker/compose.yaml down` stopper databasen og bevarer datavolumenet. Databasen beholder sin oprindelige adgangskode, indtil den ændres i MariaDB.

## Webpanelet

Next.js læser databaseforbindelsen fra serverens miljø. Til lokal udvikling kan du kopiere de relevante værdier fra Docker-konfigurationen, hvis du endnu ikke har en `.env.local`.

```sh
if [ ! -f .env.local ]; then
  (umask 077; sed -n '/^MARIADB_PASSWORD=/p; /^MARIADB_PORT=/p' docker/.env > .env.local)
fi
npm run dev
```

Hvis filen allerede findes, tilføjes `MARIADB_PASSWORD` og eventuelt `MARIADB_PORT` til den. Når webpanelet kører i Docker på samme netværk som databasen, bruges `MARIADB_HOST=<database-host>` og `MARIADB_PORT=<database-port>`.

Åbn panelet i den browserprofil og på den adresse og port, hvor rotationen blev gemt. Den importeres automatisk som **Imported team** med rytterorden, træktider, aktive ryttere, timer og næste løbstid. Browseren beholder en kopi og knytter genforsøg til samme hold. Herefter kan du oprette hold under **Create team** og vælge mellem dem i **Team**.
