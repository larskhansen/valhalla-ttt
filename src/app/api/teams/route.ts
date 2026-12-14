import { maxRiders } from "@/lib/rider-colors";
import { createTeam, listTeams } from "@/lib/team-store";
import { newTeamRide } from "@/lib/team";
import { isName, isRecord, isRide, readJson } from "@/lib/team-validation";

export const GET = async () => {
  try {
    return Response.json(await listTeams());
  } catch (error) {
    console.error("Could not list teams", error);
    return Response.json(
      { error: "Could not load teams. Try again." },
      { status: 503 },
    );
  }
};

export const POST = async (request: Request) => {
  const body = await readJson(request);
  if (
    !isRecord(body) ||
    !isName(body.name, 100) ||
    typeof body.key !== "string" ||
    !/^[a-f0-9]{32}$/.test(body.key)
  ) {
    return Response.json(
      { error: "Enter a valid team name." },
      { status: 400 },
    );
  }

  const ride = body.ride === undefined ? newTeamRide(Date.now()) : body.ride;
  if (!isRide(ride)) {
    return Response.json(
      { error: "The saved rotation could not be imported." },
      { status: 400 },
    );
  }

  if (ride.riders.length > maxRiders) {
    return Response.json(
      { error: "A team can have at most eight riders." },
      { status: 400 },
    );
  }

  try {
    return Response.json(await createTeam(body.name.trim(), body.key, ride), {
      status: 201,
    });
  } catch (error) {
    console.error("Could not create team", error);
    return Response.json(
      { error: "Could not save the team. Try again." },
      { status: 503 },
    );
  }
};
