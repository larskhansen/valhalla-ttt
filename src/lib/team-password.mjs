import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const settings = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const keyLength = 32;
const emptySalt = "0".repeat(32);
const emptyHash = "0".repeat(64);

export const teamUsername = (value) => {
  const name = typeof value === "string" ? value.trim().toLowerCase() : "";
  return /^[a-z0-9][a-z0-9_.-]{0,63}$/.test(name) ? name : null;
};

export const validTeamPassword = (value) =>
  typeof value === "string" && value.length > 0 && value.length <= 256;

export const hashTeamPassword = async (password) => {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, keyLength, settings);
  return salt + ":" + key.toString("hex");
};

export const verifyTeamPassword = async (password, stored) => {
  const parts =
    typeof stored === "string"
      ? /^([a-f0-9]{32}):([a-f0-9]{64})$/.exec(stored)
      : null;
  const key = await derive(
    password,
    parts?.[1] ?? emptySalt,
    keyLength,
    settings,
  );
  const matches = timingSafeEqual(
    key,
    Buffer.from(parts?.[2] ?? emptyHash, "hex"),
  );
  return parts !== null && matches;
};
