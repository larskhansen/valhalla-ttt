import { nextThursday, type Ride } from "./rotation";
import type { Team } from "@/lib/team";

export const selectedTeamKey = "rider-panel-selected-team";
const legacyRideKey = "zwift-ttt-ride-v1";
const importKey = "rider-panel-legacy-import-key";
const importedKey = "rider-panel-legacy-imported";

export class TeamRequestError extends Error {
  team?: Team;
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
    throw error;
  }
  return result;
};

export const readSelection = () => {
  try {
    return Number(localStorage.getItem(selectedTeamKey));
  } catch {
    return 0;
  }
};

export const rememberSelection = (id: number) => {
  try {
    localStorage.setItem(selectedTeamKey, String(id));
  } catch {
    // The selected team is still available for the current page.
  }
};

export const importLegacyTeam = async (): Promise<Team | null> => {
  const importRotation = async () => {
    let source: string | null;
    let key: string;
    try {
      source = localStorage.getItem(legacyRideKey);
      if (!source || localStorage.getItem(importedKey)) {
        return null;
      }
      key = localStorage.getItem(importKey) ?? newRequestKey();
      localStorage.setItem(importKey, key);
    } catch {
      return null;
    }

    const saved: Ride | null = JSON.parse(source);
    if (!saved) {
      throw new Error("Missing browser rotation");
    }
    const ride = {
      ...saved,
      eventAt: saved.eventAt ?? nextThursday(Date.now()),
    };
    const team = await teamRequest<Team>("", "POST", {
      name: "Imported team",
      key,
      ride,
    });
    localStorage.setItem(importedKey, String(team.id));
    return team;
  };

  return navigator.locks
    ? navigator.locks.request(importKey, importRotation)
    : importRotation();
};
