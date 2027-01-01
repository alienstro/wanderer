import { AdminFrame, AdminUserEnergyList } from "@/features/admin";

/** The admin page for the energy of each user. */
export default function AdminUserEnergyPage() {
  return (
    <AdminFrame title="User energy">
      <AdminUserEnergyList />
    </AdminFrame>
  );
}
