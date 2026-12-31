import { AdminFrame, AdminReports } from "@/features/admin";

/** The admin page with the open reports. */
export default function AdminPage() {
  return (
    <AdminFrame title="Reports">
      <AdminReports />
    </AdminFrame>
  );
}
