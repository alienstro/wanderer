import { AdminFrame, AdminModels } from "@/features/admin";

/** The admin page for the free models, the scene models and the energy settings. */
export default function AdminModelsPage() {
  return (
    <AdminFrame title="Energy and models">
      <AdminModels />
    </AdminFrame>
  );
}
