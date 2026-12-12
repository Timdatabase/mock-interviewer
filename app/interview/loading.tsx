import SignalLogo from "@/components/SignalLogo";

export default function Loading() {
  return (
    <main className="shell" aria-busy="true">
      <SignalLogo />
      <p role="status">Opening your interview room…</p>
    </main>
  );
}
