import { LearnerResultsView } from "@/features/m05-assessment/components/learner-assessment-views"

export default async function ClassResultsPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <LearnerResultsView classId={classId} />
}
