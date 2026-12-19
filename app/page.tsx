import InterviewSetup from "@/components/InterviewSetup";

export default function Home() {
  return (
    <InterviewSetup
      codingPartner={Boolean(process.env.OPENAI_API_KEY?.trim())}
    />
  );
}
