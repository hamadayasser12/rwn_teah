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
        <h1 className="text-2xl font-extrabold text-slate-900">سجل الأمان والتدقيق</h1>
        <p className="text-sm text-slate-500">
          تتبع كل عمليات الدخول، القبول، الرفض، الإيقاف، وتعديلات الباقات والإعلانات.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-right">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600">
              <tr>
                <th className="px-4 py-3">العملية</th>
                <th className="px-4 py-3">المستخدم</th>
                <th className="px-4 py-3">السنتر</th>
                <th className="px-4 py-3">الكيان</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono text-xs font-bold text-slate-800">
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
                  <td className="px-4 py-2.5 text-xs text-slate-500">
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
