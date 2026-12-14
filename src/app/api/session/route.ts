import { endTeamSession, startTeamSession } from "@/lib/team-session";
import { teamUsername, validTeamPassword } from "@/lib/team-password.mjs";
import { isRecord, readJson } from "@/lib/team-validation";

const isSecureCookie = (request: Request) => {
  const { protocol, hostname } = new URL(request.url);
  return (
    protocol === "https:" ||
    !["localhost", "127.0.0.1", "[::1]"].includes(hostname)
  );
};

export const POST = async (request: Request) => {
  const body = await readJson(request);
  const username = isRecord(body) ? teamUsername(body.username) : null;
  const password = isRecord(body) ? body.password : null;
  if (
    !username ||
    typeof password !== "string" ||
    !validTeamPassword(password)
  ) {
    return Response.json(
      { error: "Enter your team username and password." },
      { status: 400 },
    );
  }

  try {
    const result = await startTeamSession(
      username,
      password,
      isSecureCookie(request),
    );
    if (result === "limited") {
      return Response.json(
        { error: "Too many sign-in attempts. Try again later." },
        { status: 429 },
      );
    }
    if (result === "invalid") {
      return Response.json(
        { error: "Incorrect team username or password." },
        { status: 401 },
      );
    }
    return new Response(null, { status: 204 });
  } catch {
    return Response.json(
      { error: "Could not sign in. Try again." },
      { status: 503 },
    );
  }
};

export const DELETE = async (request: Request) => {
  try {
    await endTeamSession(isSecureCookie(request));
    return new Response(null, { status: 204 });
  } catch {
    return Response.json(
      { error: "Could not sign out. Try again." },
      { status: 503 },
    );
  }
};
