"use client";

import { SITE_NAME } from "@/shared/config/site";
import { useAuth } from "@/contexts/auth-context";

function roleLabel(role: string) {
  return role === "super_admin" ? "Super Admin" : "Admin";
}

export default function AdminProfilePage() {
  const { user, logout } = useAuth();

  // The admin layout only renders pages once a signed-in admin is loaded.
  if (!user) return null;

  const rows: { label: string; value: string }[] = [
    { label: "Name", value: user.name || roleLabel(user.role) },
    { label: "Email", value: user.email || "—" },
    { label: "Phone", value: user.phone || "—" },
    { label: "Role", value: roleLabel(user.role) },
  ];

  const initial = (user.name || user.email || "A").trim().charAt(0).toUpperCase();

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground">Your {SITE_NAME} admin account.</p>
      </div>

      <div className="bg-white border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center gap-4 px-5 py-5 border-b border-border">
          <div className="w-14 h-14 rounded-full bg-herb-green/10 flex items-center justify-center flex-shrink-0">
            <span className="text-herb-green text-xl font-bold">{initial}</span>
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold text-foreground truncate">{rows[0].value}</p>
            <span className="inline-block mt-1 text-xs bg-herb-green/10 text-herb-green font-semibold px-2 py-0.5 rounded-full">
              {roleLabel(user.role)}
            </span>
          </div>
        </div>

        <dl className="divide-y divide-border">
          {rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <dt className="text-sm text-muted-foreground">{row.label}</dt>
              <dd className="text-sm font-medium text-foreground text-right break-all">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <button
        onClick={logout}
        className="px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
      >
        Sign out
      </button>
    </div>
  );
}
