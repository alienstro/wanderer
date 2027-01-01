import { AdminFrame, AdminOverview } from "@/features/admin";

/** The admin page with the numbers and the problems of the app. */
export default function AdminOverviewPage() {
  return (
    <AdminFrame title="Overview">
      <AdminOverview />
    </AdminFrame>
  );
}
