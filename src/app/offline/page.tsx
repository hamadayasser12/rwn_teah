"use client";

import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md text-center shadow-md">
        <CardContent className="p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <WifiOff className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            مفيش اتصال بالإنترنت حالياً
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            اتأكد من الواي فاي أو باقة الموبايل وجرب تاني عشان تفتح RWN Teacher OS.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              إعادة المحاولة
            </Button>
            <Link href="/">
              <Button variant="outline">الرئيسية</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
