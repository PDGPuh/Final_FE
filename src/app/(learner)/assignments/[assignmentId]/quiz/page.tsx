import { TimedQuizRunnerView } from "@/features/m05-assessment/components/learner-assessment-views"

export default async function AssignmentQuizPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>
}) {
  const { assignmentId } = await params
  return <TimedQuizRunnerView assignmentId={assignmentId} />
}
