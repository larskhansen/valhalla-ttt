import { signedInTeam } from "@/lib/team-session";
import { getTeam, saveTeam } from "@/lib/team-store";
import { isInteger, isRecord, isRide, readJson } from "@/lib/team-validation";

const authorize = async (id: number) => {
  const signedIn = await signedInTeam();
  if (signedIn === null) {
    return Response.json({ error: "Sign in to continue." }, { status: 401 });
  }
  return signedIn === id ? null : missingTeam();
};

const missingTeam = () =>
  Response.json({ error: "Team not found." }, { status: 404 });

export const GET = async (
  _request: Request,
  { params }: RouteContext<"/api/teams/[id]">,
) => {
  const id = Number((await params).id);
  if (!isInteger(id, 1, 4_294_967_295)) {
    return missingTeam();
  }
  try {
    const denied = await authorize(id);
    if (denied) {
      return denied;
    }
    const team = await getTeam(id);
    return team ? Response.json(team) : missingTeam();
  } catch (error) {
    console.error("Could not load team", error);
    return Response.json(
      { error: "Could not load the team. Try again." },
      { status: 503 },
    );
  }
};

export const PUT = async (
  request: Request,
  { params }: RouteContext<"/api/teams/[id]">,
) => {
  const id = Number((await params).id);
  if (!isInteger(id, 1, 4_294_967_295)) {
    return missingTeam();
  }
  try {
    const denied = await authorize(id);
    if (denied) {
      return denied;
    }
    const body = await readJson(request);
    if (
      !isRecord(body) ||
      !isInteger(body.revision, 0, 4_294_967_294) ||
      !isRide(body.ride)
    ) {
      return Response.json({ error: "Invalid rotation." }, { status: 400 });
    }

    const saved = await saveTeam(id, body.revision, body.ride);
    if (saved === "rider-limit") {
      return Response.json(
        { error: "A team can have at most eight riders." },
        { status: 400 },
      );
    }
    if (saved) {
      return Response.json(saved);
    }

    const team = await getTeam(id);
    return team
      ? Response.json(
          {
            error:
              "This team changed in another tab. The latest rotation has been loaded. Try your change again.",
            team,
          },
          { status: 409 },
        )
      : missingTeam();
  } catch (error) {
    console.error("Could not update team", error);
    return Response.json(
      { error: "Could not save the rotation. Try again." },
      { status: 503 },
    );
  }
};
