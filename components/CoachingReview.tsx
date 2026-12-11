import {
  nextPracticeStep,
  type CoachingCheckpoint,
} from "@/lib/interview/coaching";

export default function CoachingReview({
  checkpoints,
}: {
  checkpoints: readonly CoachingCheckpoint[];
}) {
  return (
    <section className="coach-review">
      <h3>Practice debrief</h3>
      {checkpoints.length > 0 && (
        <ol>
          {checkpoints.map(({ label, detail }, index) => (
            <li key={index}>
              <strong>{label}</strong>
              <p>{detail}</p>
            </li>
          ))}
        </ol>
      )}
      <h4>Next practice step</h4>
      <p>{nextPracticeStep(checkpoints)}</p>
    </section>
  );
}
