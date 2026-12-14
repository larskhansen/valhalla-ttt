import { nextThursday, type Ride } from "./rotation";
import type { Team } from "@/lib/team";

const legacyRideKey = "zwift-ttt-ride-v1";
const importedKey = "rider-panel-legacy-imported";

export class TeamRequestError extends Error {
  team?: Team;
  status?: number;
}

export const newRequestKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
};

export const teamRequest = async <T>(
  path = "",
  method = "GET",
  data?: object,
): Promise<T> => {
  const response = await fetch("/api/teams" + path, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new TeamRequestError(result.error);
    error.team = result.team;
    error.status = response.status;
    throw error;
  }
  return result;
};

export const readLegacyRide = (): Ride | null => {
  try {
    const source = localStorage.getItem(legacyRideKey);
    if (!source || localStorage.getItem(importedKey)) {
      return null;
    }
    const ride: Ride | null = JSON.parse(source);
    if (!ride || !Array.isArray(ride.riders)) {
      return null;
    }
    return { ...ride, eventAt: ride.eventAt ?? nextThursday(Date.now()) };
  } catch {
    return null;
  }
};

export const markLegacyRideImported = (teamId: number) => {
  try {
    localStorage.setItem(importedKey, String(teamId));
  } catch {
    // The rotation has already been saved to the team.
  }
};
