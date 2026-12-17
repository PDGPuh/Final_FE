import { SplitPaneRubricGraderView } from "@/features/m05-assessment/components/instructor-assessment-views"

export default async function InstructorSubmissionGraderPage({
  params,
}: {
  params: Promise<{ classId: string; submissionId: string }>
}) {
  const { classId, submissionId } = await params
  return <SplitPaneRubricGraderView classId={classId} submissionId={submissionId} />
}
