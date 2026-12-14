/** @jest-environment jsdom */

import { afterEach, expect, jest, test } from "@jest/globals";
import { act, fireEvent, render, within } from "@testing-library/react";
import { createElement, Fragment } from "react";
import type { Ride } from "@/lib/rotation";
import type { Team } from "@/lib/team";

jest.mock("@/lib/team-client", () => ({
  ...jest.requireActual<typeof import("@/lib/team-client")>(
    "@/lib/team-client",
  ),
  teamRequest: jest.fn(),
}));

const { teamRequest } =
  jest.requireMock<typeof import("@/lib/team-client")>("@/lib/team-client");
const { TeamPanel } =
  jest.requireActual<typeof import("./team-panel")>("./team-panel");
const request = jest.mocked(teamRequest<Team>);
const initialTeam: Team = {
  id: 1,
  name: "Test team",
  revision: 1,
  ride: {
    riders: [
      { id: "alice", name: "Alice", seconds: 45, active: true },
      { id: "sam", name: "Sam", seconds: 30, active: true },
    ],
    deadline: null,
    eventAt: null,
    remaining: 45_000,
    total: 45_000,
  },
};

afterEach(() => {
  jest.useRealTimers();
});

test("syncs Sit out and Rejoin to another open team panel", async () => {
  jest.useFakeTimers();
  let stored = initialTeam;
  request.mockImplementation(async (path, method, data) => {
    expect(path).toBe("/1");
    if (method === "PUT") {
      const { revision, ride } = data as { revision: number; ride: Ride };
      expect(revision).toBe(stored.revision);
      stored = { ...stored, ride, revision: revision + 1 };
    }
    return stored;
  });

  const panel = (label: string) =>
    createElement(
      "section",
      { "aria-label": label },
      createElement(TeamPanel, { initialTeam }),
    );
  const view = render(
    createElement(
      Fragment,
      null,
      panel("First device"),
      panel("Second device"),
    ),
  );
  const first = within(view.getByRole("region", { name: "First device" }));
  const second = within(view.getByRole("region", { name: "Second device" }));
  const sitOut = "Sit Alice out";
  const rejoin = "Rejoin rotation with Alice";

  await act(async () =>
    fireEvent.click(first.getByRole("button", { name: sitOut })),
  );
  expect(stored.ride.riders.find(({ id }) => id === "alice")?.active).toBe(
    false,
  );
  expect(first.getByRole("button", { name: rejoin })).toBeDefined();
  expect(second.getByRole("button", { name: sitOut })).toBeDefined();

  await act(() => jest.advanceTimersByTimeAsync(2_000));
  expect(second.getByRole("button", { name: rejoin })).toBeDefined();

  await act(async () =>
    fireEvent.click(second.getByRole("button", { name: rejoin })),
  );
  expect(stored.ride.riders.find(({ id }) => id === "alice")?.active).toBe(
    true,
  );
  await act(() => jest.advanceTimersByTimeAsync(2_000));
  expect(first.getByRole("button", { name: sitOut })).toBeDefined();
});

test("keeps a saved rider status when an older refresh finishes late", async () => {
  jest.useFakeTimers();
  const { promise: oldRefresh, resolve: finishRefresh } =
    Promise.withResolvers<Team>();
  request.mockReturnValueOnce(oldRefresh);
  request.mockImplementationOnce(async (_path, _method, data) => ({
    ...initialTeam,
    revision: 2,
    ride: (data as { ride: Ride }).ride,
  }));

  const view = render(createElement(TeamPanel, { initialTeam }));
  await act(() => jest.advanceTimersByTimeAsync(2_000));
  expect(request).toHaveBeenCalledWith("/1");

  await act(async () =>
    fireEvent.click(view.getByRole("button", { name: "Sit Alice out" })),
  );
  await act(async () => finishRefresh(initialTeam));
  expect(
    view.getByRole("button", { name: "Rejoin rotation with Alice" }),
  ).toBeDefined();
});
