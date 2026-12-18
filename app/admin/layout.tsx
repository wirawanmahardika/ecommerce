import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getAdminSessionUser } from "@/src/modules/auth";
import AdminLayoutShell from "@/src/shared/layouts/AdminLayout";

async function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  await connection();
  const admin = await getAdminSessionUser();
  if (!admin) {
    redirect("/admin-login");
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
