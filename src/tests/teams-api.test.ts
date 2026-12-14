import { describe, expect, jest, test } from "@jest/globals";
import type { Team } from "@/lib/team";

jest.mock("@/lib/team-store", () => ({
  getTeam: jest.fn(),
  saveTeam: jest.fn(),
}));

const { getTeam, saveTeam } =
  jest.requireMock<typeof import("@/lib/team-store")>("@/lib/team-store");
jest.mock("@/lib/team-session", () => ({ signedInTeam: jest.fn() }));

const { signedInTeam } =
  jest.requireMock<typeof import("@/lib/team-session")>("@/lib/team-session");
const { GET, PUT } = jest.requireActual<
  typeof import("@/app/api/teams/[id]/route")
>("@/app/api/teams/[id]/route");

const team: Team = {
  id: 42,
  name: "Imported team",
  revision: 3,
  ride: {
    riders: [
      { id: "leader", name: "Leader", seconds: 45, active: true },
      { id: "resting", name: "Resting", seconds: 30, active: false },
    ],
    deadline: null,
    remaining: 20_000,
    total: 45_000,
    eventAt: Date.UTC(2026, 11, 17, 18),
  },
};

const request = (method: "POST" | "PUT", path: string, data: object) =>
  new Request("http://localhost/api/teams" + path, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(data),
  });

describe("team access", () => {
  const params = { params: Promise.resolve({ id: String(team.id) }) };

  test("requires a sign-in to read or save a rotation", async () => {
    jest.mocked(signedInTeam).mockResolvedValue(null);
    const read = await GET(
      new Request("http://localhost/api/teams/42"),
      params,
    );
    const write = await PUT(
      request("PUT", "/42", { revision: 3, ride: team.ride }),
      params,
    );

    expect(read.status).toBe(401);
    expect(write.status).toBe(401);
    expect(getTeam).not.toHaveBeenCalled();
    expect(saveTeam).not.toHaveBeenCalled();
  });

  test("prevents a signed-in team from reading or editing another team's rotation", async () => {
    jest.mocked(signedInTeam).mockResolvedValue(team.id + 1);
    const read = await GET(
      new Request("http://localhost/api/teams/42"),
      params,
    );
    const write = await PUT(
      request("PUT", "/42", { revision: 3, ride: team.ride }),
      params,
    );

    expect(read.status).toBe(404);
    expect(write.status).toBe(404);
    expect(getTeam).not.toHaveBeenCalled();
    expect(saveTeam).not.toHaveBeenCalled();
  });

  test("returns the signed-in team's own rotation", async () => {
    jest.mocked(signedInTeam).mockResolvedValueOnce(team.id);
    jest.mocked(getTeam).mockResolvedValueOnce(team);

    const response = await GET(
      new Request("http://localhost/api/teams/42"),
      params,
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(team);
  });
});

describe("saving a team", () => {
  const params = { params: Promise.resolve({ id: String(team.id) }) };

  test("returns the saved rotation when the revision matches", async () => {
    jest.mocked(signedInTeam).mockResolvedValueOnce(team.id);
    const updated = { ...team, revision: 4 };
    jest.mocked(saveTeam).mockResolvedValueOnce(updated);

    const response = await PUT(
      request("PUT", "/42", {
        revision: team.revision,
        ride: team.ride,
      }),
      params,
    );

    expect(response.status).toBe(200);
    expect(saveTeam).toHaveBeenCalledWith(team.id, team.revision, team.ride);
    await expect(response.json()).resolves.toEqual(updated);
  });

  test("returns the latest rotation when the submitted revision is stale", async () => {
    jest.mocked(signedInTeam).mockResolvedValueOnce(team.id);
    jest.mocked(saveTeam).mockResolvedValueOnce(null);
    jest.mocked(getTeam).mockResolvedValueOnce(team);

    const response = await PUT(
      request("PUT", "/42", {
        revision: team.revision - 1,
        ride: team.ride,
      }),
      params,
    );

    expect(response.status).toBe(409);
    expect(getTeam).toHaveBeenCalledWith(team.id);
    await expect(response.json()).resolves.toMatchObject({ team });
  });
});

test("returns the rider limit error for a signed-in team", async () => {
  jest.mocked(signedInTeam).mockResolvedValueOnce(team.id);
  jest.mocked(saveTeam).mockResolvedValueOnce("rider-limit");
  const response = await PUT(
    request("PUT", "/42", { revision: 3, ride: team.ride }),
    {
      params: Promise.resolve({ id: String(team.id) }),
    },
  );

  expect(response.status).toBe(400);
  await expect(response.json()).resolves.toEqual({
    error: "A team can have at most eight riders.",
  });
});
