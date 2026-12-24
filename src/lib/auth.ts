import bcrypt from "bcryptjs";
import crypto from "crypto";
import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSecret } from "@/lib/server-secret";
import type {
  PackageCode,
  TeacherStatus,
  TenantStatus,
  UserRole,
} from "@/generated/prisma/client";

export const SESSION_COOKIE_NAME = "rwn_session";

async function getSessionSecretKey(): Promise<Uint8Array> {
  return getServerSecret();
}

export function getSessionTtlDays(): number {
  const parsed = Number(process.env.SESSION_TTL_DAYS || "14");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 14;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function sha256(input: string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export async function createUserSession(params: {
  userId: string;
  role: UserRole;
  tenantId?: string | null;
  deviceId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = sha256(rawToken);
  const ttlMs = getSessionTtlDays() * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  const session = await prisma.userSession.create({
    data: {
      userId: params.userId,
      tenantId: params.tenantId ?? null,
      deviceId: params.deviceId ?? null,
      tokenHash,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
      expiresAt,
    },
  });

  const jwt = await new SignJWT({
    sid: session.id,
    uid: params.userId,
    role: params.role,
    tid: params.tenantId ?? null,
    th: tokenHash,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(await getSessionSecretKey());

  return { token: jwt, sessionId: session.id, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<number> {
  const result = await prisma.userSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

export interface AssistantPermissions {
  students: boolean;
  groups: boolean;
  lessons: boolean;
  attendance: boolean;
  payments: boolean;
  exams: boolean;
  reports: boolean;
}

export interface AuthContext {
  sessionId: string;
  user: {
    id: string;
    email: string;
    phone: string;
    fullName: string;
    role: UserRole;
    isActive: boolean;
  };
  assistant: {
    id: string;
    jobTitle: string;
    isActive: boolean;
    permissions: AssistantPermissions;
  } | null;
  teacher: {
    id: string;
    tenantId: string;
    status: TeacherStatus;
    tenantStatus: TenantStatus;
    rejectionReason: string | null;
    allowResubmission: boolean;
    infoRequestMessage: string | null;
    suspensionReason: string | null;
    profile: {
      fullName: string;
      phone: string;
      email: string;
      avatarUrl: string | null;
      centerName: string;
      subject: string;
      educationalStage: string;
      governorate: string;
      city: string;
      centerAddress: string;
      bio: string | null;
    } | null;
    subscription: {
      id: string;
      status: string;
      packageId: string;
      packageCode: PackageCode;
      packageNameAr: string;
      priceEgp: number;
      startsAt: Date;
      expiresAt: Date;
      maxDevices: number;
      maxStudents: number;
      enabledFeatures: string[];
      enabledAddons: string[];
      notes: string | null;
      isTrial: boolean;
      isFreeFounder: boolean;
      trialDaysLeft: number | null;
    } | null;
  } | null;
  deviceId: string | null;
  deviceBlockedReason?: string | null;
}

async function extractToken(request?: Request): Promise<string | null> {
  if (request) {
    const authHeader = request.headers.get("authorization");
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      return authHeader.slice(7).trim();
    }
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader
        .split(";")
        .map((c) => c.trim())
        .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
      if (match) {
        return decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
      }
    }
  }

  try {
    const cookieStore = await cookies();
    return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
  } catch {
    return null;
  }
}

export async function getAuthContext(request?: Request): Promise<AuthContext | null> {
  const token = await extractToken(request);
  if (!token) return null;

  let payload: {
    sid?: string;
    uid?: string;
    th?: string;
  };
  try {
    const verified = await jwtVerify(token, await getSessionSecretKey());
    payload = verified.payload as typeof payload;
  } catch {
    return null;
  }

  if (!payload.sid || !payload.uid || !payload.th) {
    return null;
  }

  const session = await prisma.userSession.findUnique({
    where: { id: payload.sid },
    include: {
      device: true,
      user: {
        include: {
          teacher: {
            include: {
              tenant: true,
              profile: true,
              subscriptions: {
                orderBy: { createdAt: "desc" },
                take: 1,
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
              },
            },
          },
          assistant: {
            include: {
              teacher: {
                include: {
                  tenant: true,
                  profile: true,
                  subscriptions: {
                    orderBy: { createdAt: "desc" },
                    take: 1,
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
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (
    !session ||
    session.revokedAt !== null ||
    session.expiresAt <= new Date() ||
    session.tokenHash !== payload.th ||
    session.userId !== payload.uid
  ) {
    return null;
  }

  const user = session.user;
  let deviceBlockedReason: string | null = null;

  if (session.device && session.device.status !== "ACTIVE") {
    deviceBlockedReason =
      session.device.status === "BLOCKED"
        ? "الجهاز ده محظور من إدارة RWN Tech"
        : "تم إلغاء تفعيل الجهاز ده من إدارة RWN Tech";
  }

  const effectiveTeacher = user.teacher ?? user.assistant?.teacher ?? null;

  // Also check explicit desktop X-Device-Fingerprint header if provided
  const deviceFp = request?.headers.get("x-device-fingerprint");
  if (!deviceBlockedReason && deviceFp && effectiveTeacher) {
    const device = await prisma.device.findUnique({
      where: {
        teacherId_deviceFingerprint: {
          teacherId: effectiveTeacher.id,
          deviceFingerprint: deviceFp,
        },
      },
    });
    if (device && device.status !== "ACTIVE") {
      deviceBlockedReason =
        device.status === "BLOCKED"
          ? "الجهاز ده محظور من إدارة RWN Tech"
          : "تم إلغاء تفعيل الجهاز ده من إدارة RWN Tech";
    }
  }

  let assistantCtx: AuthContext["assistant"] = null;
  if (user.assistant) {
    const rawPerms = (user.assistant.permissionsJson ?? {}) as Partial<AssistantPermissions>;
    assistantCtx = {
      id: user.assistant.id,
      jobTitle: user.assistant.jobTitle,
      isActive: user.assistant.isActive,
      permissions: {
        students: rawPerms.students !== false,
        groups: rawPerms.groups !== false,
        lessons: rawPerms.lessons !== false,
        attendance: rawPerms.attendance !== false,
        payments: rawPerms.payments !== false,
        exams: rawPerms.exams !== false,
        reports: rawPerms.reports === true,
      },
    };
  }

  let teacherCtx: AuthContext["teacher"] = null;
  if (effectiveTeacher) {
    const latestSub = effectiveTeacher.subscriptions[0] ?? null;
    const enabledAddons = Array.isArray(latestSub?.enabledAddonKeys)
      ? (latestSub.enabledAddonKeys as string[])
      : [];
    const packageFeatures =
      latestSub?.package.packageFeatures.map((pf) => pf.feature.key) ?? [];
    const enabledFeatures = Array.from(new Set([...packageFeatures, ...enabledAddons]));

    teacherCtx = {
      id: effectiveTeacher.id,
      tenantId: effectiveTeacher.tenantId,
      status: effectiveTeacher.status,
      tenantStatus: effectiveTeacher.tenant.status,
      rejectionReason: effectiveTeacher.rejectionReason,
      allowResubmission: effectiveTeacher.allowResubmission,
      infoRequestMessage: effectiveTeacher.infoRequestMessage,
      suspensionReason: effectiveTeacher.suspensionReason,
      profile: effectiveTeacher.profile
        ? {
            fullName: effectiveTeacher.profile.fullName,
            phone: effectiveTeacher.profile.phone,
            email: effectiveTeacher.profile.email,
            avatarUrl: effectiveTeacher.profile.avatarUrl,
            centerName: effectiveTeacher.profile.centerName,
            subject: effectiveTeacher.profile.subject,
            educationalStage: effectiveTeacher.profile.educationalStage,
            governorate: effectiveTeacher.profile.governorate,
            city: effectiveTeacher.profile.city,
            centerAddress: effectiveTeacher.profile.centerAddress,
            bio: effectiveTeacher.profile.bio,
          }
        : null,
      subscription: latestSub
        ? (() => {
            const isFreeFounder = latestSub.notes === "FREE_FOUNDER";
            const isTrial =
              !isFreeFounder &&
              (latestSub.notes === "TRIAL_3_DAYS" ||
                (latestSub.priceEgp === 0 &&
                  latestSub.notes?.includes("TRIAL") === true));
            const msLeft = latestSub.expiresAt.getTime() - Date.now();
            const trialDaysLeft = isTrial
              ? Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))
              : null;
            return {
              id: latestSub.id,
              status: latestSub.status,
              packageId: latestSub.packageId,
              packageCode: latestSub.package.code,
              packageNameAr: isFreeFounder
                ? `${latestSub.package.nameAr} (مجانية مدى الحياة)`
                : isTrial
                  ? "تجربة مجانية"
                  : latestSub.package.nameAr,
              priceEgp: latestSub.priceEgp,
              startsAt: latestSub.startsAt,
              expiresAt: latestSub.expiresAt,
              maxDevices: latestSub.maxDevices,
              maxStudents: latestSub.maxStudents,
              enabledFeatures,
              enabledAddons,
              notes: latestSub.notes,
              isTrial,
              isFreeFounder,
              trialDaysLeft,
            };
          })()
        : null,
    };
  }

  return {
    sessionId: session.id,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
    },
    assistant: assistantCtx,
    teacher: teacherCtx,
    deviceId: session.deviceId,
    deviceBlockedReason,
  };
}

/**
 * Request-scoped memoized auth context for Server Components (layout + page share 1 DB round-trip).
 */
export const getCachedAuthContext = cache(async () => getAuthContext());

export type GuardResult<T> =
  | { ok: true; auth: T }
  | { ok: false; response: NextResponse };

export async function requireAuthenticatedUser(
  request?: Request
): Promise<GuardResult<AuthContext>> {
  const auth = await getAuthContext(request);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "لازم تسجل دخول الأول", code: "UNAUTHENTICATED" },
        { status: 401 }
      ),
    };
  }
  if (auth.deviceBlockedReason) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: auth.deviceBlockedReason, code: "DEVICE_BLOCKED" },
        { status: 403 }
      ),
    };
  }
  return { ok: true, auth };
}

export async function requireSuperAdmin(
  request?: Request
): Promise<GuardResult<AuthContext>> {
  const auth = await getAuthContext(request);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "لازم تسجل دخول كمسؤول RWN Tech", code: "UNAUTHENTICATED" },
        { status: 401 }
      ),
    };
  }
  if (auth.user.role !== "SUPER_ADMIN" || !auth.user.isActive) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "مش مسموحلك تدخل على لوحة إدارة RWN Tech", code: "FORBIDDEN_ADMIN" },
        { status: 403 }
      ),
    };
  }
  return { ok: true, auth };
}

export interface ApprovedTeacherAuth extends AuthContext {
  teacher: NonNullable<AuthContext["teacher"]>;
  tenantId: string;
}

export async function requireApprovedTeacher(
  request?: Request
): Promise<GuardResult<ApprovedTeacherAuth>> {
  const auth = await getAuthContext(request);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "لازم تسجل دخول الأول عشان تكمل", code: "UNAUTHENTICATED" },
        { status: 401 }
      ),
    };
  }

  if (auth.deviceBlockedReason) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: auth.deviceBlockedReason, code: "DEVICE_BLOCKED" },
        { status: 403 }
      ),
    };
  }

  const isTeacherOrAssistant =
    (auth.user.role === "TEACHER" || auth.user.role === "ASSISTANT") && Boolean(auth.teacher);

  if (!isTeacherOrAssistant || !auth.teacher) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "الصفحة دي مخصصة لحسابات المدرسين والمساعدين بس", code: "FORBIDDEN_TEACHER" },
        { status: 403 }
      ),
    };
  }

  if (auth.user.role === "ASSISTANT" && (!auth.assistant || !auth.assistant.isActive)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "حساب المساعد ده موقوف حالياً من المدرس", code: "ASSISTANT_SUSPENDED" },
        { status: 403 }
      ),
    };
  }

  if (!auth.user.isActive || auth.teacher.status === "SUSPENDED" || auth.teacher.tenantStatus === "SUSPENDED") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            auth.teacher.suspensionReason
              ? `حسابك موقوف من إدارة RWN Tech: ${auth.teacher.suspensionReason}`
              : "حسابك موقوف حالياً من إدارة RWN Tech. تواصل مع الدعم الفني للمساعدة.",
          code: "ACCOUNT_SUSPENDED",
        },
        { status: 403 }
      ),
    };
  }

  if (auth.teacher.status === "PENDING_APPROVAL") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "حسابك مستني موافقة إدارة RWN Tech",
          code: "PENDING_APPROVAL",
        },
        { status: 403 }
      ),
    };
  }

  if (auth.teacher.status === "NEEDS_INFORMATION") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "إدارة RWN Tech طالبة منك استكمال بعض البيانات قبل تفعيل الحساب",
          code: "NEEDS_INFORMATION",
          infoRequestMessage: auth.teacher.infoRequestMessage,
        },
        { status: 403 }
      ),
    };
  }

  if (auth.teacher.status === "REJECTED") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "تم رفض طلب تسجيلك. راجع رسالة الإدارة من صفحة حالة الطلب.",
          code: "ACCOUNT_REJECTED",
          rejectionReason: auth.teacher.rejectionReason,
        },
        { status: 403 }
      ),
    };
  }

  if (auth.teacher.status !== "APPROVED" || auth.teacher.tenantStatus !== "ACTIVE") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "حسابك غير مفعل حالياً", code: "ACCOUNT_INACTIVE" },
        { status: 403 }
      ),
    };
  }

  const sub = auth.teacher.subscription;
  if (!sub || sub.status !== "ACTIVE" || sub.expiresAt <= new Date()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: sub?.isTrial
            ? "خلصت فترة التجربة المجانية (٣ أيام). تواصل مع إدارة RWN Tech لتفعيل باقتك وتكمل شغل بكل بياناتك المحفوظة."
            : "اشتراكك انتهى أو غير مفعل حالياً. تواصل مع إدارة RWN Tech للتجديد.",
          code: "SUBSCRIPTION_EXPIRED",
          isTrialExpired: sub?.isTrial ?? false,
        },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    auth: {
      ...auth,
      teacher: auth.teacher,
      tenantId: auth.teacher.tenantId,
    },
  };
}

export function hasFeature(auth: ApprovedTeacherAuth, featureKey: string): boolean {
  return auth.teacher.subscription?.enabledFeatures.includes(featureKey) ?? false;
}

export function isAssistantUser(auth: AuthContext): boolean {
  return auth.user.role === "ASSISTANT";
}

export function hasAssistantPermission(
  auth: ApprovedTeacherAuth,
  permission: keyof AssistantPermissions
): boolean {
  if (auth.user.role === "TEACHER") return true;
  if (auth.user.role === "ASSISTANT" && auth.assistant?.isActive) {
    return auth.assistant.permissions[permission] === true;
  }
  return false;
}
