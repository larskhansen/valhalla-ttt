import mariadb, {
  type Pool,
  type PoolConnection,
  type UpsertResult,
} from "mariadb";
import type { Ride } from "@/app/rotation";
import type { Team, TeamSummary } from "./team";

const server = globalThis as typeof globalThis & { riderPanelPool?: Pool };

const db = () => {
  const password = process.env.MARIADB_PASSWORD;
  if (!password) {
    throw new Error("Missing MARIADB_PASSWORD");
  }
  return (server.riderPanelPool ??= mariadb.createPool({
    host: process.env.MARIADB_HOST,
    port: Number(process.env.MARIADB_PORT),
    database: process.env.MARIADB_DATABASE,
    user: process.env.MARIADB_USER,
    password,
    connectionLimit: 5,
    acquireTimeout: 5000,
    insertIdAsNumber: true,
    bigIntAsNumber: true,
    checkNumberRange: true,
    dateStrings: true,
  }));
};

const transaction = async <T>(
  work: (connection: PoolConnection) => Promise<T>,
): Promise<T> => {
  const connection = await db().getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.release();
  }
};

const rideColumns = (ride: Ride) => {
  const eventAt =
    ride.eventAt === null
      ? null
      : new Date(ride.eventAt).toISOString().slice(0, -1).replace("T", " ");
  return [eventAt, ride.deadline, ride.remaining, ride.total];
};

const insertRiders = async (
  connection: PoolConnection,
  id: number,
  ride: Ride,
) => {
  if (!ride.riders.length) {
    return;
  }
  await connection.batch(
    "INSERT INTO team_riders (team_id, rider_key, rotation_position, name, pull_seconds, active) VALUES (?, ?, ?, ?, ?, ?)",
    ride.riders.map((rider, index) => [
      id,
      rider.id,
      index + 1,
      rider.name,
      rider.seconds,
      rider.active,
    ]),
  );
};

export const listTeams = async () => {
  return db().query<TeamSummary[]>(
    "SELECT id, name FROM teams ORDER BY name, id",
  );
};

type TeamRow = TeamSummary & {
  revision: number;
  next_event_at_utc: string | null;
  deadline_ms: number | null;
  remaining_ms: number;
  total_ms: number;
  rider_id: string | null;
  rider_name: string;
  pull_seconds: number;
  active: number;
};

export const getTeam = async (id: number): Promise<Team | null> => {
  const rows = await db().query<TeamRow[]>(
    `SELECT t.id, t.name, t.revision, t.next_event_at_utc, t.deadline_ms, t.remaining_ms, t.total_ms,
            COALESCE(r.rider_key, CAST(r.id AS CHAR)) AS rider_id, r.name AS rider_name, r.pull_seconds, r.active
     FROM teams t LEFT JOIN team_riders r ON r.team_id = t.id
     WHERE t.id = ? ORDER BY r.rotation_position`,
    [id],
  );
  const first = rows[0];
  if (!first) {
    return null;
  }
  const riders = rows.flatMap((row) =>
    row.rider_id === null
      ? []
      : [
          {
            id: row.rider_id,
            name: row.rider_name,
            seconds: row.pull_seconds,
            active: Boolean(row.active),
          },
        ],
  );
  const initialTime =
    first.revision === 0 && first.total_ms === 0
      ? (riders.find((rider) => rider.active)?.seconds ?? 0) * 1000
      : 0;
  return {
    id: first.id,
    name: first.name,
    revision: first.revision,
    ride: {
      riders,
      eventAt:
        first.next_event_at_utc === null
          ? null
          : Date.parse(first.next_event_at_utc.replace(" ", "T") + "Z"),
      deadline: first.deadline_ms,
      remaining: first.remaining_ms || initialTime,
      total: first.total_ms || initialTime,
    },
  };
};

export const createTeam = async (
  name: string,
  key: string,
  ride: Ride,
): Promise<Team> => {
  try {
    return await transaction(async (connection) => {
      const result = await connection.query<UpsertResult>(
        `INSERT INTO teams (name, creation_key, next_event_at_utc, deadline_ms, remaining_ms, total_ms)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [name, key, ...rideColumns(ride)],
      );
      const id = Number(result.insertId);
      await insertRiders(connection, id, ride);
      return { id, name, revision: 0, ride };
    });
  } catch (error) {
    if (!(error instanceof mariadb.SqlError) || error.code !== "ER_DUP_ENTRY") {
      throw error;
    }
    const [existing] = await db().query<{ id: number }[]>(
      "SELECT id FROM teams WHERE creation_key = ?",
      [key],
    );
    const team = existing && (await getTeam(existing.id));
    if (!team) {
      throw error;
    }
    return team;
  }
};

export const saveTeam = async (
  id: number,
  revision: number,
  ride: Ride,
): Promise<Team | null> => {
  return transaction(async (connection) => {
    const result = await connection.query<UpsertResult>(
      `UPDATE teams
       SET next_event_at_utc = ?, deadline_ms = ?, remaining_ms = ?, total_ms = ?, revision = revision + 1
       WHERE id = ? AND revision = ?`,
      [...rideColumns(ride), id, revision],
    );
    if (!result.affectedRows) {
      return null;
    }
    const [{ name }] = await connection.query<{ name: string }[]>(
      "SELECT name FROM teams WHERE id = ?",
      [id],
    );
    await connection.query("DELETE FROM team_riders WHERE team_id = ?", [id]);
    await insertRiders(connection, id, ride);
    return { id, name, revision: revision + 1, ride };
  });
};
