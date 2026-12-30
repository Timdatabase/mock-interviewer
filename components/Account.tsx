"use client";
import { useEffect, useState } from "react";
import { BetaAccess } from "./BetaAccess";
import styles from "./Account.module.css";

type State =
  "guest" | "member" | "waiting" | "local" | "unavailable" | "loading";
export function Account({
  children,
  sam = false,
  trial,
}: {
  children?: React.ReactNode;
  sam?: boolean;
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
      {sam && state === "waiting" && (
        <p role="status">
          You’re signed in, but this account isn’t in the beta. Sam chat and
          voice require beta access. You can keep practicing on your own.
        </p>
      )}
      {sam && state === "guest" && (
        <p role="status">
          {invite
            ? "Enter your beta code to use Sam."
            : "Sign in to check your beta access. Sam chat and voice are available to beta members."}
        </p>
      )}
      {sam && state === "unavailable" && (
        <p role="alert">
          We couldn’t check your access. Reopen Sam to try again.
        </p>
      )}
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
