import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import mariadb from "mariadb";
import { databaseOptions } from "../src/lib/database-options.mjs";
import { defaultThursdayTime, nextThursday } from "../src/lib/rotation.ts";
import {
  hashTeamPassword,
  teamUsername,
  validTeamPassword,
} from "../src/lib/team-password.mjs";

const readLogin = async () => {
  const [, , usernameArgument, teamName] = process.argv;
  if (!process.stdin.isTTY) {
    if (!teamUsername(usernameArgument)) {
      throw new Error("Supply a team username when piping a password.");
    }
    return {
      username: usernameArgument,
      teamName,
      password: readFileSync(0, "utf8").replace(/\r?\n$/, ""),
    };
  }

  let hideInput = false;
  const output = new Writable({
    write: (chunk, _encoding, done) => {
      if (!hideInput) {
        process.stdout.write(chunk);
      }
      done();
    },
  });
  const reader = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  const cancel = new AbortController();
  reader.once("SIGINT", () => cancel.abort());
  try {
    const username =
      usernameArgument ??
      (await reader.question("Team username: ", { signal: cancel.signal }));
    if (!teamUsername(username)) {
      throw new Error("Enter a valid team username.");
    }
    hideInput = true;
    process.stdout.write("Team password: ");
    const password = await reader.question("", { signal: cancel.signal });
    return { username, teamName, password };
  } finally {
    reader.close();
    if (hideInput) {
      process.stdout.write("\n");
    }
  }
};

const databaseEnvironment = () => {
  if (
    !process.env.MARIADB_HOST &&
    (existsSync("docker/.env") || existsSync("docker/.env.local"))
  ) {
    const result = spawnSync(
      "docker",
      ["compose", "config", "--format", "json"],
      { cwd: "docker", encoding: "utf8" },
    );
    if (result.status !== 0) {
      throw new Error(
        "Could not read the database settings from Docker Compose.",
      );
    }
    const settings = JSON.parse(result.stdout).services.web.environment ?? {};
    // Compose escapes dollar signs when serializing its resolved configuration.
    return Object.fromEntries(
      Object.entries(settings).map(([key, value]) => [
        key,
        value?.replaceAll("$$", "$"),
      ]),
    );
  }

  if (existsSync(".env.local")) {
    loadEnvFile(".env.local");
  }
  if (existsSync(".env")) {
    loadEnvFile(".env");
  }
  return process.env;
};

let connection;
try {
  const login = await readLogin();
  const username = teamUsername(login.username);
  const name = (login.teamName ?? username ?? "").trim();
  if (
    !username ||
    !name ||
    name.length > 100 ||
    !validTeamPassword(login.password)
  ) {
    throw new Error("Supply a valid username, team name, and password.");
  }

  const hash = await hashTeamPassword(login.password);
  connection = await mariadb.createConnection(
    databaseOptions(databaseEnvironment()),
  );
  await connection.beginTransaction();
  const matches = await connection.query(
    "SELECT id, login_username FROM teams WHERE login_username = ? OR name = ? FOR UPDATE",
    [username, name],
  );
  if (
    matches.length > 1 ||
    (matches[0]?.login_username && matches[0].login_username !== username)
  ) {
    throw new Error("Team name or username is already in use.");
  }
  if (matches.length) {
    const [{ id }] = matches;
    await connection.query(
      "UPDATE teams SET login_username = ?, password_hash = ? WHERE id = ?",
      [username, hash, id],
    );
    await connection.query("DELETE FROM team_sessions WHERE team_id = ?", [id]);
  } else {
    const eventAt = new Date(nextThursday(Date.now()))
      .toISOString()
      .slice(0, -1)
      .replace("T", " ");
    await connection.query(
      "INSERT INTO teams (name, login_username, password_hash, next_event_at_utc, thursday_time) VALUES (?, ?, ?, ?, ?)",
      [name, username, hash, eventAt, defaultThursdayTime],
    );
  }
  await connection.commit();
  console.log("Team login configured for " + username + ".");
} catch (error) {
  await connection?.rollback().catch(() => undefined);
  if (error instanceof Error && error.name === "AbortError") {
    process.exitCode = 130;
  } else {
    const messages = [
      "Team name or username is already in use.",
      "Enter a valid team username.",
      "Supply a valid username, team name, and password.",
      "Supply a team username when piping a password.",
      "Could not read the database settings from Docker Compose.",
      "Missing MariaDB connection settings.",
      "Invalid MariaDB port.",
    ];
    const code = error instanceof mariadb.SqlError ? error.code : "";
    const detail = code ? " (" + code + ")" : "";
    console.error(
      error instanceof Error && messages.includes(error.message)
        ? error.message
        : "Could not configure the team" +
            detail +
            ". Check the MariaDB settings and migrations.",
    );
    process.exitCode = 1;
  }
} finally {
  await connection?.end().catch(() => {
    console.error("Could not close the database connection.");
    process.exitCode = 1;
  });
}
