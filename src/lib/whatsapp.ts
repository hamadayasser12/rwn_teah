import prisma from "@/lib/prisma";

export const RWN_SUPPORT_PHONE = "01032190560";
export const RWN_SUPPORT_WA_INTL = "201032190560";

export function formatEgyptPhoneForWhatsApp(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("20") && digits.length >= 12) return digits;
  if (digits.startsWith("0") && digits.length === 11) return `2${digits}`;
  if (digits.length === 10 && digits.startsWith("1")) return `20${digits}`;
  if (digits.length >= 10) return digits;
  return null;
}

export function buildWhatsAppWebLink(phone: string, text: string): string {
  const intl = formatEgyptPhoneForWhatsApp(phone) || RWN_SUPPORT_WA_INTL;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

export function getRwnSupportWhatsAppUrl(customMessage?: string): string {
  const msg =
    customMessage ||
    "السلام عليكم، محتاج مساعدة بخصوص منصة RWN Teacher OS.";
  return `https://wa.me/${RWN_SUPPORT_WA_INTL}?text=${encodeURIComponent(msg)}`;
}

export type WhatsAppEventType =
  | "ATTENDANCE"
  | "ABSENT"
  | "EXAM_GRADE"
  | "PAYMENT"
  | "MANUAL";

export async function dispatchAutomatedWhatsApp(params: {
  tenantId: string;
  studentId?: string | null;
  recipientPhone: string | null | undefined;
  eventType: WhatsAppEventType;
  messageBody: string;
  forceSend?: boolean;
}): Promise<{ ok: boolean; status: "SENT" | "QUEUED" | "FAILED" | "SKIPPED"; logId?: string; reason?: string }> {
  const normalized = formatEgyptPhoneForWhatsApp(params.recipientPhone);
  if (!normalized) {
    return { ok: false, status: "SKIPPED", reason: "NO_VALID_PHONE" };
  }

  try {
    // Check if tenant has whatsapp_alerts_addon (PREMIUM)
    const activeSub = await prisma.subscription.findFirst({
      where: {
        tenantId: params.tenantId,
        status: "ACTIVE",
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      include: {
        package: {
          include: {
            packageFeatures: {
              where: { enabled: true },
              include: { feature: true },
            },
          },
        },
      },
    });

    if (!activeSub) {
      return { ok: false, status: "SKIPPED", reason: "NO_ACTIVE_SUB" };
    }

    const enabledAddons = Array.isArray(activeSub.enabledAddonKeys)
      ? (activeSub.enabledAddonKeys as string[])
      : [];
    const pkgFeatures = activeSub.package.packageFeatures.map((pf) => pf.feature.key);
    const hasWhatsAppFeature =
      pkgFeatures.includes("whatsapp_alerts_addon") ||
      enabledAddons.includes("whatsapp_alerts_addon");

    if (!hasWhatsAppFeature) {
      return { ok: false, status: "SKIPPED", reason: "FEATURE_NOT_ENABLED" };
    }

    const config = await prisma.whatsAppConfig.findUnique({
      where: { tenantId: params.tenantId },
    });

    if (!params.forceSend) {
      if (config && !config.enabled) {
        return { ok: false, status: "SKIPPED", reason: "DISABLED_BY_TEACHER" };
      }
      if (config) {
        if (params.eventType === "ATTENDANCE" && !config.autoOnAttendance) {
          return { ok: false, status: "SKIPPED", reason: "EVENT_DISABLED" };
        }
        if (params.eventType === "ABSENT" && !config.autoOnAbsent) {
          return { ok: false, status: "SKIPPED", reason: "EVENT_DISABLED" };
        }
        if (params.eventType === "EXAM_GRADE" && !config.autoOnExamGrade) {
          return { ok: false, status: "SKIPPED", reason: "EVENT_DISABLED" };
        }
        if (params.eventType === "PAYMENT" && !config.autoOnPayment) {
          return { ok: false, status: "SKIPPED", reason: "EVENT_DISABLED" };
        }
      }
    }

    const provider = config?.provider || (process.env.WHATSAPP_CLOUD_API_TOKEN ? "META_CLOUD" : "WEBHOOK");
    const apiToken = config?.apiToken || process.env.WHATSAPP_CLOUD_API_TOKEN || process.env.WHATSAPP_WEBHOOK_TOKEN || null;
    const phoneNumberId = config?.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || null;
    const apiUrl = config?.apiUrl || process.env.WHATSAPP_WEBHOOK_URL || null;

    let status: "SENT" | "QUEUED" | "FAILED" = "QUEUED";
    let providerResponse: string | null = null;
    let sentAt: Date | null = null;

    if (provider === "META_CLOUD" && apiToken && phoneNumberId) {
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneNumberId)}/messages`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: normalized,
              type: "text",
              text: { body: params.messageBody },
            }),
          }
        );
        const text = await res.text().catch(() => "");
        if (res.ok) {
          status = "SENT";
          sentAt = new Date();
          providerResponse = text.slice(0, 400);
        } else {
          status = "FAILED";
          providerResponse = `HTTP ${res.status}: ${text.slice(0, 350)}`;
        }
      } catch (err) {
        status = "FAILED";
        providerResponse = err instanceof Error ? err.message : "Network error";
      }
    } else if (provider === "ULTRAMSG" && apiUrl && apiToken) {
      try {
        const endpoint = apiUrl.endsWith("/messages/chat")
          ? apiUrl
          : `${apiUrl.replace(/\/$/, "")}/messages/chat`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: apiToken,
            to: `+${normalized}`,
            body: params.messageBody,
          }),
        });
        const text = await res.text().catch(() => "");
        if (res.ok) {
          status = "SENT";
          sentAt = new Date();
          providerResponse = text.slice(0, 400);
        } else {
          status = "FAILED";
          providerResponse = `HTTP ${res.status}: ${text.slice(0, 350)}`;
        }
      } catch (err) {
        status = "FAILED";
        providerResponse = err instanceof Error ? err.message : "Network error";
      }
    } else if (apiUrl) {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (apiToken) headers["Authorization"] = `Bearer ${apiToken}`;
        const res = await fetch(apiUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            to: normalized,
            phone: normalized,
            message: params.messageBody,
            body: params.messageBody,
            eventType: params.eventType,
            tenantId: params.tenantId,
            studentId: params.studentId ?? null,
          }),
        });
        const text = await res.text().catch(() => "");
        if (res.ok) {
          status = "SENT";
          sentAt = new Date();
          providerResponse = text.slice(0, 400);
        } else {
          status = "FAILED";
          providerResponse = `HTTP ${res.status}: ${text.slice(0, 350)}`;
        }
      } catch (err) {
        status = "FAILED";
        providerResponse = err instanceof Error ? err.message : "Network error";
      }
    } else {
      status = "QUEUED";
      providerResponse = "بانتظار ربط بوابة الإرسال التلقائي (Meta Cloud API / UltraMsg / Webhook) من صفحة واتساب";
    }

    const log = await prisma.whatsAppMessageLog.create({
      data: {
        tenantId: params.tenantId,
        studentId: params.studentId ?? null,
        recipientPhone: normalized,
        eventType: params.eventType,
        messageBody: params.messageBody,
        status,
        providerResponse,
        sentAt,
      },
    });

    return { ok: status === "SENT" || status === "QUEUED", status, logId: log.id };
  } catch (error) {
    console.error("[dispatchAutomatedWhatsApp]", error);
    return { ok: false, status: "FAILED", reason: "INTERNAL_ERROR" };
  }
}
