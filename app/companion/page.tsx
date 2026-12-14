import PracticeCompanion from "@/components/PracticeCompanion";

export default async function CompanionPage({
  searchParams,
}: PageProps<"/companion">) {
  const { problem, widget } = await searchParams;
  const slug =
    typeof problem === "string" && /^[a-z0-9-]{1,150}$/.test(problem)
      ? problem
      : undefined;

  return (
    <PracticeCompanion key={slug} problem={slug} compact={widget === "1"} />
  );
}
