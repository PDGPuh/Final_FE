import { AssignmentBuilderView } from "@/features/m04-classes/components/instructor-classes-views"

export default async function InstructorNewAssignmentPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <AssignmentBuilderView classId={classId} />
}
