"use client";
import { useEffect, useState } from "react";
import { BetaAccess } from "./BetaAccess";
import styles from "./Account.module.css";

type State =
  "guest" | "member" | "waiting" | "local" | "unavailable" | "loading";
export function Account({
  children,
  trial,
}: {
  children?: React.ReactNode;
  trial?: React.ReactNode;
}) {
  const [state, setState] = useState<State>("loading");
  const [demo, setDemo] = useState(false);
  const [invite, setInvite] = useState(false);
  const [next, setNext] = useState("/");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/auth/status", { signal: controller.signal, cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        const url = new URL(location.href);
        if (url.searchParams.get("signin") === "failed") {
          setError("Sign-in didn’t finish. Please try again.");
          url.searchParams.delete("signin");
          history.replaceState(history.state, "", url);
        }
        setNext(url.pathname + url.search);
        setDemo(data.demo === true);
        setInvite(data.invite === true);
        setState(data.state);
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("unavailable");
      });
    return () => controller.abort();
  }, []);
  async function logout() {
    try {
      if ((await fetch("/auth/logout", { method: "POST" })).ok) {
        location.reload();
        return;
      }
    } catch {}
    setError("Couldn’t sign out. Please retry.");
  }
  if (state === "local" || (state === "member" && children))
    return <>{children}</>;
  if (state === "loading")
    return children ? <span role="status">Checking access…</span> : null;
  if (demo && trial && (state === "guest" || state === "waiting"))
    return <div className={styles.account}>{trial}</div>;
  return (
    <div className={styles.account}>
      {error && <span role="alert">{error}</span>}
      {state === "waiting" && <a href="/plans#beta">Beta details</a>}
      {state === "unavailable" ? (
        <span>Sign-in unavailable</span>
      ) : state === "guest" && invite ? (
        <BetaAccess />
      ) : state === "guest" ? (
        <a href={"/auth/start?next=" + encodeURIComponent(next)}>
          Sign in with Google
        </a>
      ) : (
        <button type="button" onClick={logout}>
          Sign out
        </button>
      )}
    </div>
  );
}
