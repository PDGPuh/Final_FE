import { ClassRosterView } from "@/features/m04-classes/components/instructor-classes-views"

export default async function InstructorClassMembersPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <ClassRosterView classId={classId} />
}
