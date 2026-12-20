"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatArDateTime } from "@/lib/utils";

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { fullName: string; email: string; role: string } | null;
  tenant: { name: string } | null;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditRow[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/audit-logs")
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">سجل الأمان والتدقيق</h1>
        <p className="text-sm text-slate-400">
          تتبع كل عمليات الدخول، القبول، الرفض، الإيقاف، وتعديلات الباقات والإعلانات.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-right">
            <thead className="bg-[#0a1122] border-b border-[#1e2d4a] font-bold text-slate-300">
              <tr>
                <th className="px-4 py-3">العملية</th>
                <th className="px-4 py-3">المستخدم</th>
                <th className="px-4 py-3">السنتر</th>
                <th className="px-4 py-3">الكيان</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e2d4a]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono text-xs font-bold text-slate-100">
                    {l.action}
                  </td>
                  <td className="px-4 py-2.5">
                    {l.actor ? (
                      <div>
                        <div className="font-semibold">{l.actor.fullName}</div>
                        <Badge variant={l.actor.role === "SUPER_ADMIN" ? "purple" : "secondary"}>
                          {l.actor.role}
                        </Badge>
                      </div>
                    ) : (
                      "النظام"
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs">{l.tenant?.name || "—"}</td>
                  <td className="px-4 py-2.5 text-xs">{l.entityType}</td>
                  <td className="px-4 py-2.5 font-mono text-xs" dir="ltr">
                    {l.ipAddress || "—"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-400">
                    {formatArDateTime(l.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
