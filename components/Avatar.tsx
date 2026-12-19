import styles from "./Room.module.css";
export default function Avatar({
  state,
  level = 0,
}: {
  state: "idle" | "speaking" | "listening" | "connecting";
  level?: number;
}) {
  const activity = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  return (
    <div
      className={styles.voice}
      role="img"
      aria-label={"Sam, " + state}
      data-state={state}
    >
      {[0.3, 0.65, 1, 0.55, 0.35].map((weight, index) => (
        <i
          key={index}
          style={{ height: 5 + weight * (11 + 8 * activity) + "px" }}
        />
      ))}
    </div>
  );
}
