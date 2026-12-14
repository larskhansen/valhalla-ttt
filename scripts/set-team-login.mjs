import { readFileSync } from "node:fs";
import mariadb from "mariadb";
import { defaultThursdayTime, nextThursday } from "../src/lib/rotation.ts";
import {
  hashTeamPassword,
  teamUsername,
  validTeamPassword,
} from "../src/lib/team-password.mjs";

const username = teamUsername(process.argv[2]);
const name = (process.argv[3] ?? username ?? "").trim();
const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");

if (!username || !name || name.length > 100 || !validTeamPassword(password)) {
  console.error(
    "Supply a valid username and team name, and enter the password on standard input.",
  );
  process.exitCode = 1;
} else {
  let connection;
  try {
    const hash = await hashTeamPassword(password);
    connection = await mariadb.createConnection({
      host: process.env.MARIADB_HOST,
      port: Number(process.env.MARIADB_PORT),
      database: process.env.MARIADB_DATABASE,
      user: process.env.MARIADB_USER,
      password: process.env.MARIADB_PASSWORD,
    });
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
      await connection.query("DELETE FROM team_sessions WHERE team_id = ?", [
        id,
      ]);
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
    await connection?.rollback();
    console.error(
      error instanceof Error &&
        error.message === "Team name or username is already in use."
        ? error.message
        : "Could not configure the team. Check the MariaDB settings and migrations.",
    );
    process.exitCode = 1;
  } finally {
    await connection?.end();
  }
}
