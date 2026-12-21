import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireApprovedTeacher } from "@/lib/auth";
import { generateReceiptNumber } from "@/lib/utils";
import { getNextSequentialStudentCode } from "@/lib/student-code";
import { syncBatchSchema } from "@/lib/validations";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Hybrid Offline Synchronization Endpoint (Web + Windows Desktop Tauri + SQLite)
 * - Strictly enforces requireApprovedTeacher (blocks suspended / pending / expired accounts).
 * - Deduplicates via unique (tenantId, operationId).
 * - Applies pending client mutations with conflict handling.
 * - Returns per-operation receipts + remote changes since lastSyncedAt.
 * Client MUST only mark local SQLite ops synced after receiving explicit APPLIED/DUPLICATE ack.
 */
export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;

  const { tenantId } = guard.auth;
  const teacherId = guard.auth.teacher.id;

  try {
    const body = await request.json();
    const parsed = syncBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "بيانات المزامنة غير صالحة" },
        { status: 400 }
      );
    }

    const { deviceFingerprint, lastSyncedAt, operations } = parsed.data;

    // Verify device status if registered
    const device = await prisma.device.findUnique({
      where: {
        teacherId_deviceFingerprint: {
          teacherId,
          deviceFingerprint,
        },
      },
    });

    if (device && device.status !== "ACTIVE") {
      return NextResponse.json(
        {
          error: "الجهاز ده محظور أو ملغي التفعيل — تم منع المزامنة",
          code: "DEVICE_BLOCKED",
        },
        { status: 403 }
      );
    }

    if (device) {
      await prisma.device.update({
        where: { id: device.id },
        data: { lastSeenAt: new Date() },
      });
    }

    const results: Array<{
      operationId: string;
      status: "APPLIED" | "DUPLICATE" | "CONFLICT" | "REJECTED";
      entityId: string;
      message?: string;
    }> = [];

    for (const op of operations) {
      // 1. Idempotency / duplicate prevention
      const existingOp = await prisma.syncOperation.findUnique({
        where: {
          tenantId_operationId: {
            tenantId,
            operationId: op.operationId,
          },
        },
      });

      if (existingOp) {
        results.push({
          operationId: op.operationId,
          status: "DUPLICATE",
          entityId: existingOp.entityId,
          message: "العملية متزامنة قبل كده",
        });
        continue;
      }

      const clientTime = new Date(op.clientTimestamp);
      let syncStatus: "APPLIED" | "CONFLICT" | "REJECTED" = "APPLIED";
      let conflictResolution: string | null = null;
      let errorMessage: string | null = null;

      try {
        if (op.entityType === "student") {
          const p = op.payload;
          const existing = await prisma.student.findFirst({
            where: { id: op.entityId, tenantId },
          });

          // Validate groupId belongs to this tenant if provided
          let validatedGroupId: string | null | undefined = undefined;
          if (p.groupId !== undefined) {
            if (p.groupId === null || p.groupId === "") {
              validatedGroupId = null;
            } else {
              const grp = await prisma.group.findFirst({
                where: { id: String(p.groupId), tenantId },
                select: { id: true },
              });
              validatedGroupId = grp ? grp.id : null;
            }
          }

          if (op.action === "CREATE" || !existing) {
            // Check student limit before creating
            const maxStudents = guard.auth.teacher.subscription?.maxStudents ?? 200;
            const currentCount = await prisma.student.count({
              where: { tenantId, deletedAt: null, status: { not: "ARCHIVED" } },
            });
            if (currentCount >= maxStudents) {
              syncStatus = "REJECTED";
              errorMessage = `وصلت للحد الأقصى للطلاب في باقتك (${maxStudents})`;
            } else {
              await prisma.student.create({
                data: {
                  id: op.entityId,
                  tenantId,
                  fullName: String(p.fullName || "طالب جديد"),
                  phone: String(p.phone || "01000000000"),
                  guardianPhone: String(p.guardianPhone || p.phone || "01000000000"),
                  gradeLevel: String(p.gradeLevel || "غير محدد"),
                  groupId: validatedGroupId ?? null,
                  barcode: String(
                    p.barcode || (await getNextSequentialStudentCode(tenantId))
                  ),
                  status: "ACTIVE",
                },
              });
            }
          } else if (op.action === "UPDATE") {
            if (existing.updatedAt > clientTime) {
              syncStatus = "CONFLICT";
              conflictResolution = "SERVER_WINS_NEWER";
            } else {
              await prisma.student.update({
                where: { id: existing.id },
                data: {
                  fullName: p.fullName ? String(p.fullName) : existing.fullName,
                  phone: p.phone ? String(p.phone) : existing.phone,
                  guardianPhone: p.guardianPhone
                    ? String(p.guardianPhone)
                    : existing.guardianPhone,
                  gradeLevel: p.gradeLevel ? String(p.gradeLevel) : existing.gradeLevel,
                  groupId:
                    validatedGroupId !== undefined ? validatedGroupId : existing.groupId,
                },
              });
            }
          } else if (op.action === "DELETE") {
            await prisma.student.update({
              where: { id: existing.id },
              data: { status: "ARCHIVED" },
            });
          }
        } else if (op.entityType === "attendance") {
          const p = op.payload;
          const lessonId = String(p.lessonId || "");
          const studentId = String(p.studentId || "");
          const lesson = await prisma.lesson.findFirst({
            where: { id: lessonId, tenantId },
          });
          const student = await prisma.student.findFirst({
            where: { id: studentId, tenantId },
          });

          if (!lesson || !student) {
            syncStatus = "REJECTED";
            errorMessage = "الحصة أو الطالب غير موجود على السيرفر";
          } else {
            await prisma.attendance.upsert({
              where: { lessonId_studentId: { lessonId, studentId } },
              update: {
                status: (p.status as "PRESENT" | "ABSENT" | "LATE" | "EXCUSED") || "PRESENT",
                method: "OFFLINE_SYNC",
              },
              create: {
                id: op.entityId,
                tenantId,
                lessonId,
                studentId,
                groupId: lesson.groupId,
                status: (p.status as "PRESENT" | "ABSENT" | "LATE" | "EXCUSED") || "PRESENT",
                method: "OFFLINE_SYNC",
                scannedAt: clientTime,
              },
            });
          }
        } else if (op.entityType === "payment") {
          const p = op.payload;
          const studentId = String(p.studentId || "");
          const student = await prisma.student.findFirst({
            where: { id: studentId, tenantId },
          });
          if (!student) {
            syncStatus = "REJECTED";
            errorMessage = "الطالب غير موجود";
          } else {
            const amountDue = Math.max(0, Math.round(Number(p.amountDue || 0)));
            const amountPaid = Math.max(0, Math.min(amountDue, Math.round(Number(p.amountPaid || 0))));
            const remainingAmount = Math.max(0, amountDue - amountPaid);
            const status =
              remainingAmount === 0 ? "PAID" : amountPaid > 0 ? "PARTIAL" : "UNPAID";

            let paymentGroupId: string | null = student.groupId;
            if (p.groupId) {
              const grp = await prisma.group.findFirst({
                where: { id: String(p.groupId), tenantId },
                select: { id: true },
              });
              paymentGroupId = grp ? grp.id : student.groupId;
            }

            // Strictly scope payment lookup by tenantId to prevent cross-tenant overwrite
            const existingPayment = await prisma.payment.findFirst({
              where: { id: op.entityId, tenantId },
            });

            if (existingPayment) {
              await prisma.payment.update({
                where: { id: existingPayment.id },
                data: { amountDue, amountPaid, remainingAmount, status },
              });
            } else {
              await prisma.payment.create({
                data: {
                  id: op.entityId,
                  tenantId,
                  studentId,
                  groupId: paymentGroupId,
                  amountDue,
                  amountPaid,
                  remainingAmount,
                  status,
                  billingMonth: String(p.billingMonth || new Date().toISOString().slice(0, 7)),
                  paymentMethod:
                    (p.paymentMethod as "CASH" | "VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER") ||
                    "CASH",
                  receiptNumber: String(p.receiptNumber || generateReceiptNumber()),
                  paidAt: clientTime,
                },
              });
            }
          }
        } else if (op.entityType === "exam_result") {
          const p = op.payload;
          const examId = String(p.examId || "");
          const studentId = String(p.studentId || "");
          const exam = await prisma.exam.findFirst({
            where: { id: examId, tenantId },
          });
          const student = await prisma.student.findFirst({
            where: { id: studentId, tenantId },
          });
          if (!exam || !student) {
            syncStatus = "REJECTED";
            errorMessage = "الامتحان أو الطالب غير موجود";
          } else {
            const rawScore = Number(p.score ?? 0);
            if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > exam.maxScore) {
              syncStatus = "REJECTED";
              errorMessage = `الدرجة خارج النطاق المسموح (0 - ${exam.maxScore})`;
            } else {
              const percentage =
                Math.round(((rawScore / exam.maxScore) * 100) * 100) / 100;
              await prisma.examResult.upsert({
                where: { examId_studentId: { examId, studentId } },
                update: { score: rawScore, percentage },
                create: {
                  id: op.entityId,
                  tenantId,
                  examId,
                  studentId,
                  score: rawScore,
                  percentage,
                },
              });
            }
          }
        }
      } catch (opErr) {
        syncStatus = "REJECTED";
        errorMessage = opErr instanceof Error ? opErr.message : "خطأ أثناء المزامنة";
      }

      await prisma.syncOperation.create({
        data: {
          tenantId,
          teacherId,
          deviceId: device?.id ?? null,
          operationId: op.operationId,
          entityType: op.entityType,
          entityId: op.entityId,
          action: op.action,
          payloadJson: op.payload as Prisma.InputJsonValue,
          clientTimestamp: clientTime,
          status: syncStatus,
          conflictResolution,
          errorMessage,
        },
      });

      results.push({
        operationId: op.operationId,
        status: syncStatus,
        entityId: op.entityId,
        message: errorMessage ?? undefined,
      });
    }

    // Download remote changes since lastSyncedAt
    const sinceDate = lastSyncedAt ? new Date(lastSyncedAt) : new Date(0);
    const [groups, students, lessons, attendance, payments, exams, examResults] =
      await Promise.all([
        prisma.group.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.student.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.lesson.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.attendance.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.payment.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.exam.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
        prisma.examResult.findMany({
          where: { tenantId, updatedAt: { gt: sinceDate } },
        }),
      ]);

    return NextResponse.json({
      ok: true,
      serverTimestamp: new Date().toISOString(),
      operationResults: results,
      remoteChanges: {
        groups,
        students,
        lessons,
        attendance,
        payments,
        exams,
        examResults,
      },
    });
  } catch (error) {
    console.error("[sync POST]", error);
    return NextResponse.json(
      { error: "حصل خطأ أثناء المزامنة مع السيرفر" },
      { status: 500 }
    );
  }
}
