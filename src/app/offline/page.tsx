"use client";

import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";
import { RwnLogo } from "@/components/rwn-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#080c16] p-4 gap-6">
      <RwnLogo size="md" subtitle="RWN Tech" />
      <Card className="w-full max-w-md text-center">
        <CardContent className="p-8 space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400">
            <WifiOff className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-white">
            مفيش اتصال بالإنترنت حالياً
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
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
