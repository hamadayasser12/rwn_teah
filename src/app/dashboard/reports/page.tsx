"use client";

import * as React from "react";
import { Download, FileBarChart2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatArDateTime } from "@/lib/utils";

const REPORT_TYPES = [
  { key: "attendance", label: "تقرير الحضور والغياب" },
  { key: "students", label: "تقرير الطلاب" },
  { key: "payments", label: "تقرير المدفوعات والتحصيل" },
  { key: "outstanding", label: "تقرير المبالغ المتأخرة" },
  { key: "exams", label: "تقرير الامتحانات والدرجات" },
  { key: "groups", label: "تقرير المجموعات" },
];

interface ReportPayload {
  type: string;
  title: string;
  generatedAt: string;
  centerName: string;
  teacherName: string;
  summary: Record<string, string | number>;
  rows: Array<Record<string, string | number>>;
}

export default function ReportsPage() {
  const [type, setType] = React.useState("attendance");
  const [groupId, setGroupId] = React.useState("ALL");
  const [groups, setGroups] = React.useState<Array<{ id: string; name: string }>>([]);
  const [report, setReport] = React.useState<ReportPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/teacher/groups")
      .then((r) => r.json())
      .then((d) => setGroups(d.groups || []))
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({ type, format: "json" });
    if (groupId !== "ALL") qs.set("groupId", groupId);
    fetch(`/api/teacher/reports?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setReport(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [type, groupId]);

  const excelHref = `/api/teacher/reports?type=${type}&format=xlsx${groupId !== "ALL" ? `&groupId=${groupId}` : ""}`;
  const columns =
    report && report.rows.length > 0 ? Object.keys(report.rows[0]) : [];

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">التقارير</h1>
          <p className="text-sm text-slate-400">
            استخرج تقارير الحضور، الطلاب، المدفوعات، المتأخرات، الامتحانات، والمجموعات بصيغة Excel أو PDF.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={excelHref}>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" />
              تصدير Excel
            </Button>
          </a>
          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            طباعة / حفظ PDF
          </Button>
        </div>
      </div>

      {/* Report Tabs + Group Filter */}
      <Card className="no-print">
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
            {REPORT_TYPES.map((rt) => (
              <Button
                key={rt.key}
                size="sm"
                className="w-full sm:w-auto text-xs"
                variant={type === rt.key ? "default" : "outline"}
                onClick={() => setType(rt.key)}
              >
                {rt.label}
              </Button>
            ))}
          </div>
          <Select
            className="md:w-56"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
          >
            <option value="ALL">كل المجموعات</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </CardContent>
      </Card>

      {/* Printable Report Sheet */}
      {loading || !report ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#16223d]" />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="border-b border-[#1e2d4a] bg-[#0a1122]/80">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-blue-400 text-xs font-bold">
                  <FileBarChart2 className="h-4 w-4" />
                  RWN Teacher OS — {report.centerName}
                </div>
                <CardTitle className="mt-1 text-xl">{report.title}</CardTitle>
                <div className="text-xs text-slate-400 mt-1">
                  المدرس: {report.teacherName} • تاريخ الإصدار:{" "}
                  {formatArDateTime(report.generatedAt)}
                </div>
              </div>
            </div>

            {Object.keys(report.summary).length > 0 ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                {Object.entries(report.summary).map(([k, v]) => (
                  <div
                    key={k}
                    className="rounded-xl border border-[#1e2d4a] bg-[#0e1629] px-4 py-2.5"
                  >
                    <div className="text-xs text-slate-400">{k}</div>
                    <div className="text-lg font-extrabold text-white">{v}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </CardHeader>

          <CardContent className="p-0">
            {report.rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                مفيش بيانات في التقرير ده حالياً.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-right">
                  <thead className="bg-[#0a1122] border-b border-[#1e2d4a] font-bold text-slate-200">
                    <tr>
                      {columns.map((col) => (
                        <th key={col} className="px-4 py-3 whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2d4a]">
                    {report.rows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-[#0a1122]/70">
                        {columns.map((col) => (
                          <td key={col} className="px-4 py-2.5 whitespace-nowrap">
                            {row[col]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
