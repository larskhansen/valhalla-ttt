"use client";

import { useState, type FormEvent } from "react";
import shared from "../../styles/shared.module.css";
import styles from "./team-login.module.css";

export const TeamLogin = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: form.get("username"),
          password: form.get("password"),
        }),
      });
      if (response.ok) {
        window.location.reload();
        return;
      }
      const result = await response.json();
      setError(result.error || "Could not sign in. Try again.");
    } catch {
      setError("Could not sign in. Try again.");
    }
    setBusy(false);
  };

  return (
    <section className={styles.login} aria-labelledby="team-login-title">
      <h2 id="team-login-title">Team sign-in</h2>
      <form className={styles.form} noValidate onSubmit={signIn}>
        <label htmlFor="username">Team username</label>
        <input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={64}
          required
          disabled={busy}
        />
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={256}
          required
          disabled={busy}
        />
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <button type="submit" className={shared.start} disabled={busy}>
          Sign in
        </button>
      </form>
    </section>
  );
};
