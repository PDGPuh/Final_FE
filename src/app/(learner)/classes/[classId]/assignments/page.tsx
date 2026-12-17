import { ClassAssignmentsView } from "@/features/m04-classes/components/learner-classes-views"

export default async function ClassAssignmentsPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <ClassAssignmentsView classId={classId} />
}
