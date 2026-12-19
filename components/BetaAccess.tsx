"use client";
import { useRef, useState } from "react";
import styles from "./Account.module.css";

export function BetaAccess() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(
      new FormData(event.currentTarget).get("code") ?? "",
    ).trim();
    setPending(true);
    setError("");
    try {
      const res = await fetch("/auth/invite", { method: "POST", body: code });
      if (res.ok) {
        location.reload();
        return;
      }
      setError(
        res.status === 401
          ? "That code didn’t match. Check the full code and try again."
          : "Couldn’t check your code. Please retry.",
      );
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}>
        Enter beta code
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="beta-heading"
      >
        <form onSubmit={submit}>
          <h2 id="beta-heading">Join the private beta</h2>
          <p>
            Use your invitation to unlock Sam. Each code includes three voice
            starts per day. Written practice is open to everyone.
          </p>
          <label>
            Beta code
            <input
              name="code"
              type="password"
              autoComplete="off"
              maxLength={64}
              required
              autoFocus
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <div>
            <button type="button" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button type="submit" disabled={pending}>
              {pending ? "Checking…" : "Unlock Sam"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
