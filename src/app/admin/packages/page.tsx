"use client";

import * as React from "react";
import { Edit3, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatArNumber, formatEgp } from "@/lib/utils";

interface FeatureRow {
  id: string;
  key: string;
  nameAr: string;
  isAddon: boolean;
}

interface PackageRow {
  id: string;
  code: string;
  nameAr: string;
  descriptionAr: string | null;
  priceEgp: number;
  durationDays: number;
  maxDevices: number;
  maxStudents: number;
  isActive: boolean;
  packageFeatures: Array<{ enabled: boolean; feature: FeatureRow }>;
  _count: { subscriptions: number };
}

export default function AdminPackagesPage() {
  const [packages, setPackages] = React.useState<PackageRow[]>([]);
  const [features, setFeatures] = React.useState<FeatureRow[]>([]);
  const [editing, setEditing] = React.useState<PackageRow | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    nameAr: "",
    descriptionAr: "",
    priceEgp: "500",
    durationDays: "30",
    maxDevices: "2",
    maxStudents: "350",
    featureKeys: [] as string[],
  });

  const loadData = React.useCallback(async () => {
    const res = await fetch("/api/admin/packages");
    const data = await res.json();
    setPackages(data.packages || []);
    setFeatures(data.features || []);
  }, []);

  React.useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const openEdit = (pkg: PackageRow) => {
    setEditing(pkg);
    setForm({
      nameAr: pkg.nameAr,
      descriptionAr: pkg.descriptionAr || "",
      priceEgp: String(pkg.priceEgp),
      durationDays: String(pkg.durationDays),
      maxDevices: String(pkg.maxDevices),
      maxStudents: String(pkg.maxStudents),
      featureKeys: pkg.packageFeatures
        .filter((pf) => pf.enabled)
        .map((pf) => pf.feature.key),
    });
  };

  const toggleFeature = (key: string) => {
    setForm((prev) => ({
      ...prev,
      featureKeys: prev.featureKeys.includes(key)
        ? prev.featureKeys.filter((k) => k !== key)
        : [...prev.featureKeys, key],
    }));
  };

  const savePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/admin/packages/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nameAr: form.nameAr,
        descriptionAr: form.descriptionAr,
        priceEgp: Number(form.priceEgp),
        durationDays: Number(form.durationDays),
        maxDevices: Number(form.maxDevices),
        maxStudents: Number(form.maxStudents),
        featureKeys: form.featureKeys,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setFeedback(data.message);
      setEditing(null);
      loadData();
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">
          إدارة باقات الاشتراك
        </h1>
        <p className="text-sm text-slate-400">
          عدّل الأسعار، المدة، عدد الأجهزة، عدد الطلاب، والمميزات المتاحة لكل باقة ديناميكياً من قاعدة البيانات.
        </p>
      </div>

      {feedback ? (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-sm font-bold text-emerald-300">
          {feedback}
        </div>
      ) : null}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {packages.map((pkg) => {
          const enabledFeatures = pkg.packageFeatures.filter((pf) => pf.enabled);
          return (
            <Card key={pkg.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <Badge variant="purple">{pkg.code}</Badge>
                    <CardTitle className="mt-2">{pkg.nameAr}</CardTitle>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openEdit(pkg)}>
                    <Edit3 className="h-4 w-4" />
                    تعديل
                  </Button>
                </div>
                <p className="text-xs text-slate-400 mt-1">{pkg.descriptionAr}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl bg-[#0a1122] p-3.5 flex items-baseline justify-between">
                  <span className="text-2xl font-extrabold text-white">
                    {formatEgp(pkg.priceEgp)}
                  </span>
                  <span className="text-xs text-slate-400">
                    كل {formatArNumber(pkg.durationDays)} يوم
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-indigo-500/15 p-2">
                    <div className="text-slate-400">الأجهزة</div>
                    <div className="font-extrabold">{formatArNumber(pkg.maxDevices)}</div>
                  </div>
                  <div className="rounded-lg bg-blue-500/15 p-2">
                    <div className="text-slate-400">الطلاب</div>
                    <div className="font-extrabold">{formatArNumber(pkg.maxStudents)}</div>
                  </div>
                  <div className="rounded-lg bg-emerald-500/12 p-2">
                    <div className="text-slate-400">مشتركين</div>
                    <div className="font-extrabold">
                      {formatArNumber(pkg._count.subscriptions)}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5" />
                    المميزات المفعلة ({enabledFeatures.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {enabledFeatures.map((pf) => (
                      <Badge key={pf.feature.id} variant="secondary">
                        {pf.feature.nameAr}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={`تعديل باقة: ${editing?.nameAr || ""} (${editing?.code || ""})`}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={savePackage} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>اسم الباقة</Label>
              <Input
                required
                value={form.nameAr}
                onChange={(e) => setForm((p) => ({ ...p, nameAr: e.target.value }))}
              />
            </div>
            <div>
              <Label>السعر (ج.م)</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.priceEgp}
                onChange={(e) => setForm((p) => ({ ...p, priceEgp: e.target.value }))}
              />
            </div>
            <div>
              <Label>مدة الاشتراك (يوم)</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.durationDays}
                onChange={(e) =>
                  setForm((p) => ({ ...p, durationDays: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>الحد الأقصى للأجهزة</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.maxDevices}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxDevices: e.target.value }))
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label>الحد الأقصى للطلاب</Label>
              <Input
                type="number"
                min={10}
                required
                value={form.maxStudents}
                onChange={(e) =>
                  setForm((p) => ({ ...p, maxStudents: e.target.value }))
                }
              />
            </div>
          </div>

          <div>
            <Label>المميزات المتاحة في الباقة</Label>
            <div className="grid gap-2 sm:grid-cols-2 rounded-xl border border-[#1e2d4a] p-3">
              {features.map((f) => (
                <label
                  key={f.key}
                  className="flex items-center gap-2 text-xs font-semibold cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.featureKeys.includes(f.key)}
                    onChange={() => toggleFeature(f.key)}
                  />
                  <span>{f.nameAr}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(null)}
            >
              إلغاء
            </Button>
            <Button type="submit">حفظ إعدادات الباقة</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
