import { ChallengeDetailView } from "@/features/m09-gamification/components/challenges-views"

export default async function ChallengeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <ChallengeDetailView challengeId={id} />
}
