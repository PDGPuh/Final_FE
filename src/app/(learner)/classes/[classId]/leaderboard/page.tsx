import { ClassLeaderboardView } from "@/features/m09-gamification/components/leaderboard-view"

export default async function ClassLeaderboardPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <ClassLeaderboardView classId={classId} />
}
