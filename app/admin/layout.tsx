import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/src/modules/auth";
import AdminLayoutShell from "@/src/shared/layouts/AdminLayout";

async function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    redirect("/login");
  }
  return <AdminLayoutShell>{children}</AdminLayoutShell>;
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-base-200">
          <span className="loading loading-spinner loading-md text-primary" />
        </div>
      }
    >
      <AdminAuthGuard>{children}</AdminAuthGuard>
    </Suspense>
  );
}
