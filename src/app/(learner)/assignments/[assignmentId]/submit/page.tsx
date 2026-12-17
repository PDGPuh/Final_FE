import { ReportSubmissionView } from "@/features/m05-assessment/components/learner-assessment-views"

export default async function AssignmentSubmitPage({
  params,
}: {
  params: Promise<{ assignmentId: string }>
}) {
  const { assignmentId } = await params
  return <ReportSubmissionView assignmentId={assignmentId} />
}
