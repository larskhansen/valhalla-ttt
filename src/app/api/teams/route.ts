import { signedInTeam } from "@/lib/team-session";
import { getTeam } from "@/lib/team-store";

export const GET = async () => {
  try {
    const id = await signedInTeam();
    if (id === null) {
      return Response.json({ error: "Sign in to continue." }, { status: 401 });
    }
    const team = await getTeam(id);
    return Response.json(team ? [{ id: team.id, name: team.name }] : []);
  } catch {
    return Response.json(
      { error: "Could not load the team. Try again." },
      { status: 503 },
    );
  }
};
