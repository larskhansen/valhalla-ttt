import { isRiderColor } from "./rider-colors";
import { isThursdayTime, type Ride, type Rider } from "./rotation";

const earliestEvent = Date.UTC(1000, 0, 1);
const latestEvent = Date.UTC(9999, 11, 31, 23, 59, 59, 999);

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const isInteger = (
  value: unknown,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): value is number => {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= min &&
    value <= max
  );
};

export const isName = (value: unknown, max: number): value is string => {
  return (
    typeof value === "string" && value.length <= max && value.trim().length > 0
  );
};

const isRider = (value: unknown): value is Rider => {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    /^[A-Za-z0-9_-]{1,64}$/.test(value.id) &&
    isName(value.name, 32) &&
    isInteger(value.seconds, 1, 599) &&
    typeof value.active === "boolean" &&
    (value.color === undefined || isRiderColor(value.color))
  );
};

export const isRide = (value: unknown): value is Ride => {
  if (
    !isRecord(value) ||
    !Array.isArray(value.riders) ||
    !value.riders.every(isRider)
  ) {
    return false;
  }

  const colors = value.riders.flatMap(({ color }) =>
    color === undefined ? [] : [color],
  );
  return (
    new Set(colors).size === colors.length &&
    new Set(value.riders.map((rider) => rider.id)).size ===
      value.riders.length &&
    (value.thursdayTime === undefined || isThursdayTime(value.thursdayTime)) &&
    (value.eventAt === null ||
      isInteger(value.eventAt, earliestEvent, latestEvent)) &&
    (value.deadline === null ||
      (isInteger(value.deadline, 0) &&
        value.riders.some((rider) => rider.active))) &&
    isInteger(value.remaining, 0) &&
    isInteger(value.total, value.remaining)
  );
};

export const readJson = async (request: Request): Promise<unknown> => {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  ) {
    return null;
  }
  try {
    return await request.json();
  } catch {
    return null;
  }
};
