import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import type { UpsertResult } from "mariadb";
import { verifyTeamPassword } from "./team-password.mjs";
import { db } from "./team-store";

const cookieName = "rider_panel_session";
const sessionHours = 12;
const attempts = new Map<string, { count: number; until: number }>();
let pendingVerifications = 0;

const digest = (token: string) => createHash("sha256").update(token).digest();

const sessionToken = async () => {
  const token = (await cookies()).get(cookieName)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
};

export const signedInTeam = async (): Promise<number | null> => {
  const token = await sessionToken();
  if (!token) {
    return null;
  }
  const [session] = await db().query<{ team_id: number }[]>(
    "SELECT team_id FROM team_sessions WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP(3)",
    [token],
  );
  return session?.team_id ?? null;
};

export const startTeamSession = async (
  username: string,
  password: string,
  secure: boolean,
): Promise<"signed-in" | "invalid" | "limited"> => {
  if (pendingVerifications >= 2) {
    return "limited";
  }
  const now = Date.now();
  let attempt = attempts.get(username);
  if (!attempt || attempt.until <= now) {
    for (const [name, previous] of attempts) {
      if (previous.until <= now) {
        attempts.delete(name);
      }
    }
    if (attempts.size >= 512) {
      const oldest = attempts.keys().next().value;
      if (oldest !== undefined) {
        attempts.delete(oldest);
      }
    }
    attempt = { count: 0, until: now + 5 * 60 * 1000 };
    attempts.set(username, attempt);
  }
  if (attempt.count >= 10) {
    return "limited";
  }

  attempt.count++;
  pendingVerifications++;
  try {
    const [team] = await db().query<
      { id: number; password_hash: string | null }[]
    >("SELECT id, password_hash FROM teams WHERE login_username = ?", [
      username,
    ]);
    const verified = await verifyTeamPassword(password, team?.password_hash);
    if (!verified || !team?.password_hash) {
      return "invalid";
    }

    const token = randomBytes(32).toString("hex");
    const result = await db().query<UpsertResult>(
      `INSERT INTO team_sessions (token_hash, team_id, expires_at)
       SELECT ?, id, DATE_ADD(UTC_TIMESTAMP(3), INTERVAL ? HOUR)
       FROM teams WHERE id = ? AND password_hash = ?`,
      [digest(token), sessionHours, team.id, team.password_hash],
    );
    if (!result.affectedRows) {
      return "invalid";
    }
    await db().query(
      "DELETE FROM team_sessions WHERE expires_at <= UTC_TIMESTAMP(3)",
    );
    (await cookies()).set(cookieName, token, {
      httpOnly: true,
      secure,
      sameSite: "strict",
      path: "/",
      maxAge: sessionHours * 3600,
    });
    attempts.delete(username);
    return "signed-in";
  } finally {
    pendingVerifications--;
  }
};

export const endTeamSession = async (secure: boolean) => {
  const token = await sessionToken();
  if (token) {
    await db().query("DELETE FROM team_sessions WHERE token_hash = ?", [token]);
  }
  (await cookies()).set(cookieName, "", {
    httpOnly: true,
    secure,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
};
