import { ClassAnalyticsView } from "@/features/m05-assessment/components/instructor-assessment-views"

export default async function InstructorClassAnalyticsPage({
  params,
}: {
  params: Promise<{ classId: string }>
}) {
  const { classId } = await params
  return <ClassAnalyticsView classId={classId} />
}
