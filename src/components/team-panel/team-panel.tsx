"use client";

import { useEffect, useRef, useState } from "react";
import { RidePanel } from "@/components/ride-panel/ride-panel";
import type { Ride } from "@/lib/rotation";
import type { Team } from "@/lib/team";
import {
  markLegacyRideImported,
  readLegacyRide,
  teamRequest,
  TeamRequestError,
} from "@/lib/team-client";
import shared from "../../styles/shared.module.css";
import styles from "./team-panel.module.css";

export const TeamPanel = ({ initialTeam }: { initialTeam: Team }) => {
  const [team, setTeam] = useState(initialTeam);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legacyRide, setLegacyRide] = useState<Ride | null>(null);
  const operation = useRef(false);

  useEffect(() => {
    const start = window.setTimeout(() => setLegacyRide(readLegacyRide()), 0);
    return () => window.clearTimeout(start);
  }, []);

  const teamId = team.id;
  useEffect(() => {
    let disposed = false;
    let refreshing = false;

    const refresh = async () => {
      if (document.hidden || refreshing || operation.current) {
        return;
      }

      refreshing = true;
      try {
        const latest = await teamRequest<Team>("/" + teamId);
        if (!disposed && !operation.current) {
          setTeam((current) =>
            latest.id === current.id && latest.revision > current.revision
              ? latest
              : current,
          );
        }
      } catch (failure) {
        if (
          !disposed &&
          !operation.current &&
          failure instanceof TeamRequestError &&
          failure.status === 401
        ) {
          window.location.reload();
        }
      } finally {
        refreshing = false;
      }
    };

    const interval = window.setInterval(refresh, 2_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [teamId]);

  const run = async (work: () => Promise<void>, fallback: string) => {
    if (operation.current) {
      return false;
    }
    operation.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (failure) {
      if (failure instanceof TeamRequestError) {
        if (failure.status === 401) {
          window.location.reload();
        }
        if (failure.team) {
          setTeam(failure.team);
        }
      }
      setError(
        failure instanceof TeamRequestError && failure.message
          ? failure.message
          : fallback,
      );
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  };

  const saveRide = (ride: Ride) =>
    run(async () => {
      setTeam(
        await teamRequest<Team>("/" + team.id, "PUT", {
          revision: team.revision,
          ride,
        }),
      );
    }, "Could not save the rotation. Try again.");

  const importRide = async () => {
    if (!legacyRide || team.ride.riders.length) {
      return;
    }
    const ride = team.ride.thursdayTime
      ? {
          ...legacyRide,
          thursdayTime: team.ride.thursdayTime,
          eventAt: team.ride.eventAt,
        }
      : legacyRide;
    if (await saveRide(ride)) {
      markLegacyRideImported(team.id);
      setLegacyRide(null);
    }
  };

  const signOut = () =>
    run(async () => {
      const response = await fetch("/api/session", { method: "DELETE" });
      if (!response.ok) {
        throw new Error("Could not sign out");
      }
      window.location.reload();
    }, "Could not sign out. Try again.");

  return (
    <>
      <div className={styles.toolbar}>
        <h2>{team.name}</h2>
        <button
          type="button"
          className={shared.add}
          disabled={busy}
          onClick={signOut}
        >
          Sign out
        </button>
      </div>
      {error && (
        <p className={styles.status} role="alert">
          {error}
        </p>
      )}
      {legacyRide && !team.ride.riders.length && (
        <button
          type="button"
          className={shared.add}
          onClick={importRide}
          disabled={busy}
        >
          Import browser rotation
        </button>
      )}
      <RidePanel
        key={team.id}
        savedRide={team.ride}
        error={error}
        busy={busy}
        onSave={saveRide}
      />
    </>
  );
};
