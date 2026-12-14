import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { maxRiders } from "@/lib/rider-colors";
import type { Rider } from "@/lib/rotation";
import shared from "../../styles/shared.module.css";
import styles from "./rider-manager.module.css";

type MoveRider = (id: string, direction: -1 | 1) => void;

type RiderOrderButtonsProps = {
  rider: Rider;
  first: boolean;
  last?: boolean;
  onMove: MoveRider;
};

export const RiderOrderButtons = ({
  rider,
  first,
  last,
  onMove,
}: RiderOrderButtonsProps) => {
  return (
    <>
      <button
        type="button"
        className={styles.arrow}
        title="Move up"
        aria-label={"Move " + rider.name + " up"}
        disabled={first}
        onClick={() => onMove(rider.id, -1)}
      >
        ↑
      </button>
      <button
        type="button"
        className={styles.arrow}
        title="Move down"
        aria-label={"Move " + rider.name + " down"}
        disabled={last}
        onClick={() => onMove(rider.id, 1)}
      >
        ↓
      </button>
    </>
  );
};

type RiderManagerProps = {
  active: Rider[];
  skipped: Rider[];
  onAdd: (name: string, seconds: number) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onMove: MoveRider;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDuration: (id: string, seconds: number) => Promise<boolean>;
  error: string | null;
};

type ManagerView =
  { step: "list" } | { step: "add" } | { step: "delete"; rider: Rider };

const saveOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }
};

export const RiderManager = ({
  active,
  skipped,
  onAdd,
  onDelete,
  onMove,
  onRename,
  onDuration,
  error,
}: RiderManagerProps) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState<ManagerView>({ step: "list" });

  const isFull = active.length + skipped.length >= maxRiders;

  const showList = () => {
    setView({ step: "list" });
  };

  const addRider = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isFull) {
      return;
    }
    const form = event.currentTarget;
    const nameField = form.elements.namedItem("name") as HTMLInputElement;
    const name = nameField.value.trim();
    if (!name) {
      nameField.setCustomValidity("Enter a rider name.");
      nameField.reportValidity();
      return;
    }

    const durationField = form.elements.namedItem(
      "duration",
    ) as HTMLInputElement;
    if (!durationField.validity.valid) {
      durationField.setCustomValidity(
        "Enter a whole number from 1 to 599 seconds.",
      );
      durationField.reportValidity();
      return;
    }
    if (await onAdd(name, durationField.valueAsNumber)) {
      showList();
    }
  };

  const renderRow = (rider: Rider, index?: number) => {
    return (
      <li key={rider.id} className={styles.managerRow}>
        <span className={styles.position}>
          {index === undefined ? "–" : index + 1}
        </span>
        <input
          key={rider.name}
          aria-label={"Name for " + rider.name}
          defaultValue={rider.name}
          maxLength={32}
          onBlur={async (event) => {
            const input = event.currentTarget;
            const name = input.value.trim() || rider.name;
            input.value = name;
            if (name !== rider.name && !(await onRename(rider.id, name))) {
              input.value = rider.name;
            }
          }}
          onKeyDown={saveOnEnter}
        />
        <input
          key={rider.seconds}
          aria-label={"Pull time for " + rider.name + " in seconds"}
          type="number"
          min={1}
          max={599}
          step={1}
          required
          defaultValue={rider.seconds}
          onBlur={async (event) => {
            const input = event.currentTarget;
            if (!input.validity.valid) {
              input.value = String(rider.seconds);
            } else if (
              input.valueAsNumber !== rider.seconds &&
              !(await onDuration(rider.id, input.valueAsNumber))
            ) {
              input.value = String(rider.seconds);
            }
          }}
          onKeyDown={saveOnEnter}
        />
        <div className={shared.rowActions}>
          {index !== undefined && (
            <RiderOrderButtons
              rider={rider}
              first={index === 0}
              last={index === active.length - 1}
              onMove={onMove}
            />
          )}
          <button
            type="button"
            className={styles.managerDelete}
            aria-label={"Delete " + rider.name}
            onClick={() => setView({ step: "delete", rider })}
          >
            Delete
          </button>
        </div>
      </li>
    );
  };

  return (
    <>
      <button
        type="button"
        className={shared.add + " " + styles.open}
        onClick={() => dialog.current?.showModal()}
      >
        Manage riders
      </button>
      <dialog
        ref={dialog}
        className={shared.dialog + " " + styles.managerDialog}
        aria-labelledby="rider-manager-title"
        onClose={showList}
      >
        {error && (
          <p className={shared.dialogError} role="alert">
            {error}
          </p>
        )}
        {view.step === "list" && (
          <>
            <h2 id="rider-manager-title">Manage riders</h2>
            <div className={styles.managerToolbar}>
              <button
                type="button"
                className={shared.start}
                autoFocus
                disabled={isFull}
                onClick={() => setView({ step: "add" })}
              >
                <span aria-hidden="true">+</span> Add rider
              </button>
              <button
                type="button"
                className={shared.extend}
                onClick={() => dialog.current?.close()}
              >
                Close
              </button>
            </div>
            {isFull && <p>A team can have at most eight riders.</p>}
            {active.length + skipped.length > 0 && (
              <div className={styles.managerHeading} aria-hidden="true">
                <span>Rider</span>
                <span>Pull time (s)</span>
              </div>
            )}
            {active.length > 0 && (
              <ol
                className={styles.managerList}
                aria-label="Active rider order"
              >
                {active.map(renderRow)}
              </ol>
            )}
            {skipped.length > 0 && (
              <section
                className={styles.managerSkipped}
                aria-labelledby="manager-skipped-title"
              >
                <h3 id="manager-skipped-title">Sitting out</h3>
                <ul className={styles.managerList}>
                  {skipped.map((rider) => renderRow(rider))}
                </ul>
              </section>
            )}
            {active.length + skipped.length === 0 && <p>No riders yet.</p>}
          </>
        )}
        {view.step === "add" && (
          <form noValidate onSubmit={addRider}>
            <h2 id="rider-manager-title">Add rider</h2>
            <label htmlFor="manager-rider-name">Rider name</label>
            <input
              id="manager-rider-name"
              name="name"
              type="text"
              maxLength={32}
              autoFocus
              required
              onChange={(event) => event.currentTarget.setCustomValidity("")}
            />
            <label htmlFor="manager-rider-duration">Pull time in seconds</label>
            <input
              id="manager-rider-duration"
              name="duration"
              type="number"
              min={1}
              max={599}
              step={1}
              defaultValue={60}
              required
              onChange={(event) => event.currentTarget.setCustomValidity("")}
            />
            <div className={shared.dialogActions}>
              <button
                type="button"
                className={shared.extend}
                onClick={showList}
              >
                Back
              </button>
              <button type="submit" className={shared.start} disabled={isFull}>
                Add rider
              </button>
            </div>
          </form>
        )}
        {view.step === "delete" && (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              if (await onDelete(view.rider.id)) {
                showList();
              }
            }}
          >
            <h2 id="rider-manager-title">Delete rider</h2>
            <p className={styles.deletePrompt}>
              Delete {view.rider.name} from the team?
            </p>
            <div className={shared.dialogActions}>
              <button
                type="button"
                className={shared.extend}
                autoFocus
                onClick={showList}
              >
                Cancel
              </button>
              <button type="submit" className={styles.deleteConfirm}>
                Delete rider
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
};
