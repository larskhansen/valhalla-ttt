import { describe, expect, jest, test } from "@jest/globals";
import type { Team } from "@/lib/team";

jest.mock("@/lib/team-store", () => ({
  createTeam: jest.fn(),
  getTeam: jest.fn(),
  saveTeam: jest.fn(),
}));

const { createTeam, getTeam, saveTeam } =
  jest.requireMock<typeof import("@/lib/team-store")>("@/lib/team-store");
const { PUT } = jest.requireActual<typeof import("@/app/api/teams/[id]/route")>(
  "@/app/api/teams/[id]/route",
);
const { POST } = jest.requireActual<typeof import("@/app/api/teams/route")>(
  "@/app/api/teams/route",
);

const key = "1234567890abcdef1234567890abcdef";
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

describe("creating a team", () => {
  test("creates a fresh, empty rotation with the next Thursday event", async () => {
    jest.spyOn(Date, "now").mockReturnValue(Date.UTC(2026, 11, 14, 12));
    jest
      .mocked(createTeam)
      .mockImplementationOnce(async (name, _key, ride) => ({
        id: 42,
        name,
        revision: 0,
        ride,
      }));

    const response = await POST(
      request("POST", "", { name: "  New Team  ", key }),
    );

    expect(response.status).toBe(201);
    expect(createTeam).toHaveBeenCalledWith("New Team", key, {
      riders: [],
      deadline: null,
      remaining: 0,
      total: 0,
      eventAt: Date.UTC(2026, 11, 17, 18),
    });
  });

  test("passes the browser rotation and its retry key to storage intact", async () => {
    jest.mocked(createTeam).mockResolvedValueOnce(team);

    const response = await POST(
      request("POST", "", {
        name: team.name,
        key,
        ride: team.ride,
      }),
    );

    expect(response.status).toBe(201);
    expect(createTeam).toHaveBeenCalledWith(team.name, key, team.ride);
    await expect(response.json()).resolves.toEqual(team);
  });

  test("rejects an invalid import before calling storage", async () => {
    const response = await POST(
      request("POST", "", {
        name: team.name,
        key,
        ride: { ...team.ride, remaining: -1 },
      }),
    );

    expect(response.status).toBe(400);
    expect(createTeam).not.toHaveBeenCalled();
  });
});

describe("saving a team", () => {
  const params = { params: Promise.resolve({ id: String(team.id) }) };

  test("returns the saved rotation when the revision matches", async () => {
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

test("rejects creating a team from a rotation with nine riders", async () => {
  const riders = Array.from({ length: 9 }, (_, index) => ({
    ...team.ride.riders[0],
    id: String(index),
  }));
  const response = await POST(
    request("POST", "", {
      name: team.name,
      key,
      ride: { ...team.ride, riders },
    }),
  );

  expect(response.status).toBe(400);
  expect(createTeam).not.toHaveBeenCalled();
});
