import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePullSound } from "./pull-sound";
import { newRequestKey } from "@/lib/team-client";
import {
  RiderManager,
  RiderOrderButtons,
} from "@/components/rider-manager/rider-manager";
import {
  advanceRide,
  changeDuration,
  cutPull,
  defaultThursdayTime,
  eventInput,
  isThursdayTime,
  nextThursday,
  remainingTime,
  scheduledEventAt,
  setLine,
  type Ride,
  type Rider,
} from "@/lib/rotation";
import {
  availableRiderColor,
  maxRiders,
  riderColorNames,
  riderColors,
  type RiderColor,
} from "@/lib/rider-colors";
import shared from "../../styles/shared.module.css";
import styles from "./ride-panel.module.css";

const eventDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const eventTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Copenhagen",
  hour: "2-digit",
  minute: "2-digit",
});

const currentTime = () => Date.now();

const timeParts = (milliseconds: number) => {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ].map((value) => String(value).padStart(2, "0"));
};

type RiderRowProps = {
  rider: Rider;
  index?: number;
  last?: boolean;
  onMove: (id: string, direction: -1 | 1) => void;
  onToggle: (id: string) => void;
  onEditColor: (id: string) => void;
  onDuration: (id: string, seconds: number) => Promise<boolean>;
};

const RiderRow = ({
  rider,
  index,
  last,
  onMove,
  onToggle,
  onEditColor,
  onDuration,
}: RiderRowProps) => {
  const [durationDraft, setDurationDraft] = useState<string | null>(null);

  const saveDuration = async () => {
    if (durationDraft === null) {
      return;
    }

    const seconds = Number(durationDraft);
    if (seconds >= 1 && seconds <= 599 && seconds !== rider.seconds) {
      await onDuration(rider.id, seconds);
    }
    setDurationDraft(null);
  };

  return (
    <li className={index === 0 ? styles.currentRider : undefined}>
      <span className={styles.position}>
        {index === undefined ? "–" : index + 1}
      </span>
      <div className={styles.riderTitle}>
        <span className={styles.riderName}>{rider.name}</span>
        {index === 0 && <span className={styles.riderStatus}>Leader</span>}
        {index === 1 && <span className={styles.riderStatus}>Next</span>}
      </div>
      <div className={styles.riderPull}>
        <button
          type="button"
          className={styles.colorSwatch}
          style={{
            backgroundColor: rider.color ? riderColors[rider.color] : undefined,
          }}
          aria-label={`Change color for ${rider.name}: ${rider.color ?? "Unassigned"}`}
          title={rider.color ?? "Choose a color"}
          aria-haspopup="dialog"
          onClick={() => onEditColor(rider.id)}
        />
        <input
          className={styles.duration}
          type="text"
          inputMode="numeric"
          aria-label={`Pull time for ${rider.name} in seconds`}
          value={durationDraft ?? rider.seconds}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (/^[0-9]{0,3}$/.test(value)) {
              setDurationDraft(value);
            }
          }}
          onBlur={saveDuration}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
      </div>
      <div className={shared.rowActions}>
        {index !== undefined && (
          <RiderOrderButtons
            rider={rider}
            first={index === 0}
            last={last}
            onMove={onMove}
          />
        )}
        <button
          type="button"
          className={styles.skip}
          data-active={rider.active}
          onClick={() => onToggle(rider.id)}
          aria-label={
            rider.active
              ? `Sit ${rider.name} out`
              : `Rejoin rotation with ${rider.name}`
          }
        >
          {rider.active ? "Sit out" : "Rejoin"}
        </button>
      </div>
    </li>
  );
};

type RidePanelProps = {
  savedRide: Ride;
  busy: boolean;
  error: string | null;
  onSave: (ride: Ride) => Promise<boolean>;
};

export const RidePanel = ({
  savedRide,
  busy,
  error,
  onSave,
}: RidePanelProps) => {
  const [now, setNow] = useState<number | null>(null);
  const [eventDraft, setEventDraft] = useState("");
  const eventAt =
    now === null ? savedRide.eventAt : scheduledEventAt(savedRide, now);
  const eventDialog = useRef<HTMLDialogElement>(null);
  const colorDialog = useRef<HTMLDialogElement>(null);
  const [colorRiderId, setColorRiderId] = useState<string | null>(null);
  const upcomingEvent = useRef<number | null>(null);

  useEffect(() => {
    const updateClock = () => setNow(currentTime());
    const initialize = window.setTimeout(updateClock, 0);
    const interval = window.setInterval(updateClock, 250);
    document.addEventListener("visibilitychange", updateClock);
    return () => {
      window.clearTimeout(initialize);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", updateClock);
    };
  }, []);

  useEffect(() => {
    if (now === null) {
      return;
    }

    const { deadline, riders } = savedRide;
    // Only start events whose countdown this panel observed before zero.
    if (eventAt === null || now < eventAt) {
      upcomingEvent.current = eventAt;
      return;
    }
    if (upcomingEvent.current !== eventAt || deadline !== null) {
      upcomingEvent.current = null;
      return;
    }
    if (busy) {
      return;
    }

    upcomingEvent.current = null;
    const first = riders.find((rider) => rider.active);
    if (first) {
      const total = first.seconds * 1000;
      void onSave({
        ...savedRide,
        deadline: eventAt + total,
        remaining: total,
        total,
      });
    }
  }, [busy, eventAt, now, onSave, savedRide]);

  const ride = now === null ? savedRide : advanceRide(savedRide, now);
  const active = ride.riders.filter((rider) => rider.active);
  const skipped = ride.riders.filter((rider) => !rider.active);
  const [front, next] = active;
  const colorRider = ride.riders.find(({ id }) => id === colorRiderId);
  const running = ride.deadline !== null;
  const { sound, enableSound, toggleSound } = usePullSound(
    ride.deadline,
    eventAt,
  );
  const timeLeft = now === null ? ride.remaining : remainingTime(ride, now);
  const pullSeconds = Math.ceil(timeLeft / 1000);
  const minutes = String(Math.floor(pullSeconds / 60)).padStart(2, "0");
  const seconds = String(pullSeconds % 60).padStart(2, "0");
  const eventStarted = now !== null && eventAt !== null && now >= eventAt;
  const countdown =
    eventAt !== null && now !== null
      ? timeParts(eventAt - now)
      : ["--", "--", "--"];

  const updateRide = (change: (current: Ride, time: number) => Ride) => {
    const time = currentTime();
    setNow(time);
    const current = advanceRide(savedRide, time);
    const updated = change(current, time);
    return updated === current ? Promise.resolve(true) : onSave(updated);
  };

  const toggleTimer = () => {
    if (!running && sound !== "muted") {
      void enableSound();
    }
    updateRide((current, time) => {
      if (!current.riders.some((rider) => rider.active)) {
        return current;
      }
      if (current.deadline === null) {
        return { ...current, deadline: time + current.remaining };
      }
      return {
        ...current,
        deadline: null,
        remaining: remainingTime(current, time),
      };
    });
  };

  const extendPull = () => {
    updateRide((current, time) => {
      if (!current.riders.some((rider) => rider.active)) {
        return current;
      }
      return {
        ...current,
        total: current.total + 10_000,
        remaining: remainingTime(current, time) + 10_000,
        deadline: current.deadline === null ? null : current.deadline + 10_000,
      };
    });
  };

  const moveRider = (id: string, direction: -1 | 1) => {
    updateRide((current, time) => {
      const line = current.riders.filter((rider) => rider.active);
      const index = line.findIndex((rider) => rider.id === id);
      const destination = index + direction;
      if (index < 0 || !line[destination]) {
        return current;
      }

      [line[index], line[destination]] = [line[destination], line[index]];
      return setLine(
        current,
        [...line, ...current.riders.filter((rider) => !rider.active)],
        time,
      );
    });
  };

  const toggleRider = (id: string) => {
    updateRide((current, time) => {
      const rider = current.riders.find((entry) => entry.id === id);
      if (!rider) {
        return current;
      }

      const others = current.riders.filter((entry) => entry.id !== id);
      return setLine(
        current,
        [...others, { ...rider, active: !rider.active }],
        time,
      );
    });
  };

  const saveEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isThursdayTime(eventDraft)) {
      const input = event.currentTarget.elements.namedItem(
        "event",
      ) as HTMLInputElement;
      input.setCustomValidity(
        "Enter a Thursday start time in Copenhagen time.",
      );
      input.reportValidity();
      return;
    }
    if (
      await updateRide((current, time) => ({
        ...current,
        thursdayTime: eventDraft,
        eventAt: nextThursday(time, eventDraft),
      }))
    ) {
      eventDialog.current?.close();
    }
  };

  const addRider = (name: string, seconds: number) => {
    if (savedRide.riders.length >= maxRiders) {
      return Promise.resolve(false);
    }
    const color = availableRiderColor(savedRide.riders);
    const rider = {
      id: newRequestKey(),
      name,
      seconds,
      active: true,
      color,
    };
    return updateRide((current, time) =>
      setLine(current, [...current.riders, rider], time),
    );
  };

  const editColor = (id: string) => {
    setColorRiderId(id);
    colorDialog.current?.showModal();
  };

  const chooseColor = async (color: RiderColor) => {
    const saved = await updateRide((current) => {
      const rider = current.riders.find(({ id }) => id === colorRiderId);
      if (!rider || rider.color === color) {
        return current;
      }
      return {
        ...current,
        riders: current.riders.map((entry) => {
          if (entry.id === rider.id) {
            return { ...entry, color };
          }
          if (entry.color === color) {
            return { ...entry, color: rider.color };
          }
          return entry;
        }),
      };
    });
    if (saved) {
      colorDialog.current?.close();
    }
  };

  const deleteRider = (id: string) => {
    return updateRide((current, time) =>
      setLine(
        current,
        current.riders.filter((rider) => rider.id !== id),
        time,
      ),
    );
  };

  const renameRider = (id: string, name: string) => {
    return updateRide((current) => ({
      ...current,
      riders: current.riders.map((rider) =>
        rider.id === id ? { ...rider, name } : rider,
      ),
    }));
  };

  const setDuration = (id: string, seconds: number) => {
    return updateRide((current, time) =>
      changeDuration(current, id, seconds, time),
    );
  };

  return (
    <fieldset
      className={styles.ridePanel}
      disabled={busy}
      aria-label="Team rotation"
    >
      <section className={styles.event} aria-labelledby="event-title">
        <div className={styles.eventHeader}>
          <div>
            <h2 id="event-title">
              <span aria-hidden="true" /> Next event
            </h2>
            <p>
              {eventAt === null
                ? `Thursday · ${ride.thursdayTime ?? defaultThursdayTime} Copenhagen time`
                : `${eventDate.format(eventAt)} · ${eventTime.format(eventAt)} Copenhagen time`}
            </p>
          </div>
          <button
            type="button"
            className={styles.eventEdit}
            onClick={() => {
              setEventDraft(
                ride.thursdayTime ??
                  (eventAt === null
                    ? defaultThursdayTime
                    : eventInput(eventAt).slice(-5)),
              );
              eventDialog.current?.showModal();
            }}
          >
            Edit time
          </button>
        </div>
        <div
          className={styles.countdown}
          role="timer"
          aria-label="Time until the event starts"
        >
          {countdown.map((part, index) => (
            <div className={styles.timeGroup} key={index}>
              <span className={styles.eventDigits}>{part}</span>
              <span className={styles.unit}>
                {["Hours", "Minutes", "Seconds"][index]}
              </span>
            </div>
          ))}
        </div>
        {eventStarted && (
          <p className={styles.eventStarted}>Event start time reached</p>
        )}
      </section>

      <section className={styles.pull} aria-label="Pull timer">
        <div className={styles.pullStats}>
          <div>
            <h2 className={styles.pullLabel}>
              <span aria-hidden="true" /> Leader
            </h2>
            <p className={styles.front} aria-live="polite">
              {front?.name ?? "—"}
            </p>
          </div>
          <div className={styles.pullCenter}>
            <p className={styles.pullLabel}>Time left</p>
            <p
              className={styles.pullTime}
              role="timer"
              aria-label="Time left on the current pull"
            >
              {front ? `${minutes}:${seconds}` : "—"}
            </p>
          </div>
          <div className={styles.pullNext}>
            <p className={styles.pullLabel}>Next</p>
            <p className={styles.next} aria-live="polite">
              {next?.name ?? "—"}
            </p>
          </div>
        </div>
        <div className={styles.progress} aria-hidden="true">
          <div
            style={{
              width: `${ride.total ? (timeLeft / ride.total) * 100 : 0}%`,
            }}
          />
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            className={shared.start}
            onClick={toggleTimer}
            disabled={!front}
          >
            <span
              className={running ? styles.pauseIcon : styles.playIcon}
              aria-hidden="true"
            />
            {running ? "Pause timer" : "Start timer"}
          </button>
          <button
            type="button"
            className={shared.extend}
            onClick={extendPull}
            disabled={!front}
          >
            +10 sec
          </button>
          <button
            type="button"
            className={styles.cut}
            onClick={() => updateRide(cutPull)}
            disabled={!next}
          >
            Next rider <span aria-hidden="true">→</span>
          </button>
          <button
            type="button"
            className={shared.extend}
            aria-label="Countdown sound"
            aria-pressed={sound === "on"}
            onClick={toggleSound}
          >
            {sound === "on"
              ? "Sound on"
              : sound === "unavailable"
                ? "Sound unavailable"
                : "Sound off"}
          </button>
        </div>
      </section>

      <section className={styles.roster} aria-labelledby="roster-title">
        <header className={styles.rosterHeader}>
          <div>
            <h2 id="roster-title">Rider rotation</h2>
            <p>
              {active.length} {active.length === 1 ? "rider" : "riders"} in
              rotation
            </p>
          </div>
          <RiderManager
            active={active}
            skipped={skipped}
            onAdd={addRider}
            onDelete={deleteRider}
            onMove={moveRider}
            onRename={renameRider}
            onDuration={setDuration}
            error={error}
          />
        </header>
        {active.length > 0 && (
          <div className={styles.lineHeading} aria-hidden="true">
            <span>Pull (s)</span>
          </div>
        )}
        <ol className={styles.line} aria-label="Active rider order">
          {active.map((rider, index) => (
            <RiderRow
              key={rider.id}
              rider={rider}
              index={index}
              last={index === active.length - 1}
              onMove={moveRider}
              onToggle={toggleRider}
              onEditColor={editColor}
              onDuration={setDuration}
            />
          ))}
        </ol>
        {active.length === 0 && (
          <p className={styles.empty}>No active riders.</p>
        )}
        {skipped.length > 0 && (
          <div className={styles.skipped}>
            <h3>Sitting out</h3>
            <ul className={styles.line}>
              {skipped.map((rider) => (
                <RiderRow
                  key={rider.id}
                  rider={rider}
                  onMove={moveRider}
                  onToggle={toggleRider}
                  onEditColor={editColor}
                  onDuration={setDuration}
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      <dialog
        ref={colorDialog}
        className={shared.dialog + " " + styles.colorDialog}
        aria-labelledby="color-dialog-title"
        onClose={() => setColorRiderId(null)}
      >
        <h2 id="color-dialog-title">Rider color</h2>
        {colorRider && (
          <ul className={styles.colorOptions}>
            {riderColorNames.map((color) => {
              const owner = ride.riders.find(
                (rider) => rider.color === color && rider.id !== colorRider.id,
              );
              return (
                <li key={color}>
                  <button
                    type="button"
                    className={styles.colorOption}
                    aria-pressed={colorRider.color === color}
                    onClick={() => void chooseColor(color)}
                  >
                    <span
                      className={styles.colorSwatch}
                      style={{ backgroundColor: riderColors[color] }}
                      aria-hidden="true"
                    />
                    <span>
                      {color}
                      {owner && <small>Swap with {owner.name}</small>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {error && (
          <p className={shared.dialogError} role="alert">
            {error}
          </p>
        )}
        <div className={shared.dialogActions}>
          <button
            type="button"
            className={shared.extend}
            onClick={() => colorDialog.current?.close()}
          >
            Cancel
          </button>
        </div>
      </dialog>

      <dialog
        ref={eventDialog}
        className={shared.dialog}
        aria-labelledby="event-dialog-title"
      >
        <form noValidate onSubmit={saveEvent}>
          <h2 id="event-dialog-title">Thursday start time</h2>
          <label htmlFor="event">Thursday start time in Copenhagen time</label>
          <input
            id="event"
            name="event"
            type="time"
            value={eventDraft}
            required
            onChange={(event) => {
              event.currentTarget.setCustomValidity("");
              setEventDraft(event.currentTarget.value);
            }}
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
              onClick={() => eventDialog.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className={shared.start}>
              Save time
            </button>
          </div>
        </form>
      </dialog>
    </fieldset>
  );
};
