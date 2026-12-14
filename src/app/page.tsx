"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Team, TeamSummary } from "@/lib/team";
import { RidePanel } from "@/components/ride-panel/ride-panel";
import type { Ride } from "@/lib/rotation";
import {
  importLegacyTeam,
  newRequestKey,
  readSelection,
  rememberSelection,
  teamRequest,
  TeamRequestError,
} from "@/lib/team-client";
import shared from "../styles/shared.module.css";
import styles from "./page.module.css";

const errorMessage = (error: unknown, fallback: string) => {
  return error instanceof TeamRequestError ? error.message : fallback;
};

const Home = () => {
  const [teams, setTeams] = useState<TeamSummary[] | null>(null);
  const [team, setTeam] = useState<Team | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importFailed, setImportFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const operation = useRef(false);
  const createDialog = useRef<HTMLDialogElement>(null);
  const creation = useRef<{ name: string; key: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      try {
        const list = await teamRequest<TeamSummary[]>();
        let imported: Team | null = null;
        try {
          imported = await importLegacyTeam();
        } catch {
          if (!cancelled) {
            setImportFailed(true);
          }
        }

        if (imported && !list.some(({ id }) => id === imported.id)) {
          list.push(imported);
        }
        const selected =
          imported ?? list.find(({ id }) => id === readSelection()) ?? list[0];
        const initial =
          selected &&
          (selected === imported
            ? imported
            : await teamRequest<Team>("/" + selected.id));
        if (cancelled) {
          return;
        }
        setTeams(list);
        setTeam(initial ?? null);
        if (initial) {
          rememberSelection(initial.id);
        }
      } catch (failure) {
        if (!cancelled) {
          setError(errorMessage(failure, "Could not load teams. Try again."));
        }
      } finally {
        if (!cancelled) {
          setBusy(false);
        }
      }
    };

    const start = window.setTimeout(() => void initialize(), 0);
    return () => {
      cancelled = true;
      window.clearTimeout(start);
    };
  }, [attempt]);

  const reload = () => {
    setBusy(true);
    setError(null);
    setImportFailed(false);
    setAttempt((current) => current + 1);
  };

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
      if (failure instanceof TeamRequestError && failure.team) {
        setTeam(failure.team);
      }
      setError(errorMessage(failure, fallback));
      return false;
    } finally {
      operation.current = false;
      setBusy(false);
    }
  };

  const selectTeam = (id: number) => {
    return run(async () => {
      setTeam(await teamRequest<Team>("/" + id));
      rememberSelection(id);
    }, "Could not switch teams. Try again.");
  };

  const createTeam = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const input = form.elements.namedItem("name") as HTMLInputElement;
    const name = input.value.trim();
    if (!name) {
      input.setCustomValidity("Enter a team name.");
      input.reportValidity();
      return;
    }

    const created = await run(async () => {
      if (creation.current?.name !== name) {
        creation.current = { name, key: newRequestKey() };
      }
      const { key } = creation.current;
      const saved = await teamRequest<Team>("", "POST", { name, key });
      setTeams((list) => [
        ...(list ?? []).filter(({ id }) => id !== saved.id),
        { id: saved.id, name: saved.name },
      ]);
      setTeam(saved);
      rememberSelection(saved.id);
    }, "Could not create the team. Try again.");
    if (created) {
      creation.current = null;
      form.reset();
      createDialog.current?.close();
    }
  };

  const saveRide = (ride: Ride) => {
    if (!team) {
      return Promise.resolve(false);
    }
    return run(async () => {
      setTeam(
        await teamRequest<Team>("/" + team.id, "PUT", {
          revision: team.revision,
          ride,
        }),
      );
    }, "Could not save the rotation. Try again.");
  };

  const teamOptions = [...(teams ?? [])].sort(
    (a, b) => a.name.localeCompare(b.name) || a.id - b.id,
  );

  return (
    <main className={styles.dashboard}>
      <header className={styles.header}>
        <span className={styles.mark} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <h1>
          Zwift <span>TTT</span>
        </h1>
      </header>

      {teams && (
        <div className={styles.teamBar}>
          <div className={styles.teamPicker}>
            <label htmlFor="active-team">Team</label>
            <select
              id="active-team"
              value={team?.id ?? ""}
              disabled={busy || !teams.length}
              onChange={(event) =>
                void selectTeam(Number(event.currentTarget.value))
              }
            >
              {!teams.length && <option value="">No teams yet</option>}
              {teamOptions.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className={shared.add}
            disabled={busy}
            onClick={() => {
              setError(null);
              createDialog.current?.showModal();
            }}
          >
            Create team
          </button>
        </div>
      )}

      {busy && !teams && (
        <p className={styles.teamStatus} role="status">
          Loading teams…
        </p>
      )}
      {error && (
        <p className={styles.teamStatus} role="alert">
          {error}
        </p>
      )}
      {importFailed && (
        <p className={styles.teamStatus} role="alert">
          The browser rotation is still saved here.{" "}
          <button
            type="button"
            className={shared.extend}
            disabled={busy}
            onClick={reload}
          >
            Retry import
          </button>
        </p>
      )}
      {!teams && error && (
        <button type="button" className={shared.add} onClick={reload}>
          Retry loading teams
        </button>
      )}
      {team && (
        <RidePanel
          key={team.id}
          savedRide={team.ride}
          error={error}
          busy={busy}
          onSave={saveRide}
        />
      )}

      <dialog
        ref={createDialog}
        className={shared.dialog}
        aria-labelledby="create-team-title"
      >
        <form noValidate onSubmit={createTeam}>
          <h2 id="create-team-title">Create team</h2>
          <label htmlFor="new-team-name">Team name</label>
          <input
            id="new-team-name"
            name="name"
            maxLength={100}
            autoFocus
            required
            disabled={busy}
            onChange={(event) => event.currentTarget.setCustomValidity("")}
          />
          {error && (
            <p className={shared.dialogError} role="alert">
              {error}
            </p>
          )}
          <div className={shared.dialogActions}>
            <button
              type="button"
              className={shared.extend}
              disabled={busy}
              onClick={() => createDialog.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className={shared.start} disabled={busy}>
              Create team
            </button>
          </div>
        </form>
      </dialog>
    </main>
  );
};

export default Home;
