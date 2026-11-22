import { notFound } from "next/navigation";
import { FixtureStudio } from "./studio";
export default async function FixturePage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { platform } = await searchParams;
  return <FixtureStudio platform={platform === "linkedin" ? "linkedin" : "instagram"} />;
}
