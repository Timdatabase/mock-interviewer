import type { Feedback } from "@/lib/interview/progress";
export default function FeedbackCard({ value }: { value: Feedback }) {
  return (
    <article>
      <h3>AI feedback</h3>
      <p>
        <strong>Strength · </strong>
        {value.strength}
      </p>
      <p>
        <strong>Gap · </strong>
        {value.gap}
      </p>
      <p>
        <strong>Try next · </strong>
        {value.nextStep}
      </p>
    </article>
  );
}
