import { z } from "zod";

const egyptPhoneRegex = /^(\+20|0)?1[0125][0-9]{8}$/;

export const registerTeacherSchema = z
  .object({
    fullName: z.string().trim().min(3, "الاسم بالكامل لازم يكون ٣ حروف على الأقل").max(120),
    phone: z
      .string()
      .trim()
      .regex(egyptPhoneRegex, "اكتب رقم موبايل مصري صحيح (مثال: 01012345678)"),
    email: z.string().trim().toLowerCase().email("اكتب بريد إلكتروني صحيح"),
    password: z
      .string()
      .min(8, "كلمة المرور لازم تكون ٨ حروف أو أرقام على الأقل")
      .max(100),
    confirmPassword: z.string(),
    avatarFileId: z.string().uuid().optional().nullable(),
    avatarUrl: z.string().optional().nullable(),
    centerName: z.string().trim().min(2, "اكتب اسم السنتر أو النشاط").max(120),
    subject: z.string().trim().min(2, "اختار المادة الدراسية").max(80),
    educationalStage: z.string().trim().min(2, "اختار المرحلة التعليمية").max(80),
    governorate: z.string().trim().min(2, "اختار المحافظة").max(60),
    city: z.string().trim().min(2, "اكتب المدينة أو المنطقة").max(80),
    centerAddress: z.string().trim().min(4, "اكتب عنوان السنتر بالتفصيل").max(250),
    bio: z.string().trim().max(600).optional().nullable(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "كلمة المرور وتأكيد كلمة المرور مش متطابقين",
    path: ["confirmPassword"],
  });

export const resubmitTeacherSchema = z.object({
  fullName: z.string().trim().min(3, "الاسم بالكامل لازم يكون ٣ حروف على الأقل").max(120),
  phone: z
    .string()
    .trim()
    .regex(egyptPhoneRegex, "اكتب رقم موبايل مصري صحيح"),
  avatarFileId: z.string().uuid().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  centerName: z.string().trim().min(2, "اكتب اسم السنتر أو النشاط").max(120),
  subject: z.string().trim().min(2, "اختار المادة الدراسية").max(80),
  educationalStage: z.string().trim().min(2, "اختار المرحلة التعليمية").max(80),
  governorate: z.string().trim().min(2, "اختار المحافظة").max(60),
  city: z.string().trim().min(2, "اكتب المدينة").max(80),
  centerAddress: z.string().trim().min(4, "اكتب عنوان السنتر").max(250),
  bio: z.string().trim().max(600).optional().nullable(),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "اكتب البريد الإلكتروني أو رقم الموبايل"),
  password: z.string().min(1, "اكتب كلمة المرور"),
  deviceFingerprint: z.string().trim().max(120).optional(),
  deviceName: z.string().trim().max(120).optional(),
  platform: z.enum(["WEB", "WINDOWS_DESKTOP"]).optional(),
  osVersion: z.string().trim().max(80).optional(),
  appVersion: z.string().trim().max(40).optional(),
});

export const approveTeacherSchema = z.object({
  packageCode: z.enum(["STARTER", "BASIC", "PRO", "PREMIUM", "CUSTOM"]).default("BASIC"),
  durationDays: z.coerce.number().int().min(1).max(3650).optional(),
  startsAt: z.string().optional(),
  expiresAt: z.string().optional(),
  maxDevices: z.coerce.number().int().min(1).max(100).optional(),
  maxStudents: z.coerce.number().int().min(10).max(50000).optional(),
  priceEgp: z.coerce.number().int().min(0).max(1000000).optional(),
  adminNotes: z.string().trim().max(500).optional(),
});

export const rejectTeacherSchema = z.object({
  rejectionReason: z.string().trim().min(5, "اكتب سبب الرفض بوضوح").max(500),
  allowResubmission: z.boolean().default(true),
  adminNotes: z.string().trim().max(500).optional(),
});

export const requestInfoTeacherSchema = z.object({
  infoRequestMessage: z.string().trim().min(5, "اكتب تفاصيل البيانات المطلوبة").max(500),
  adminNotes: z.string().trim().max(500).optional(),
});

export const suspendTeacherSchema = z.object({
  suspensionReason: z.string().trim().min(3, "اكتب سبب الإيقاف").max(500),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2, "اكتب اسم المجموعة").max(120),
  gradeLevel: z.string().trim().min(2, "اكتب الصف الدراسي").max(80),
  subject: z.string().trim().max(80).optional().nullable(),
  scheduleText: z.string().trim().min(2, "اكتب مواعيد المجموعة").max(200),
  monthlyFee: z.coerce.number().int().min(0, "قيمة الاشتراك لازم تكون صفر أو أكتر").max(100000),
  maxStudents: z.coerce.number().int().min(1).max(5000).optional().nullable(),
  isActive: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const studentSchema = z.object({
  fullName: z.string().trim().min(2, "اكتب اسم الطالب").max(120),
  phone: z.string().trim().min(8, "اكتب رقم موبايل الطالب").max(20),
  guardianPhone: z.string().trim().min(8, "اكتب رقم موبايل ولي الأمر").max(20),
  gradeLevel: z.string().trim().min(2, "اكتب الصف الدراسي").max(80),
  groupId: z.string().uuid().optional().nullable(),
  status: z.enum(["ACTIVE", "ARCHIVED", "SUSPENDED"]).optional(),
  barcode: z.string().trim().min(3).max(60).optional(),
  avatarFileId: z.string().uuid().optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const lessonSchema = z.object({
  groupId: z.string().uuid("اختار المجموعة"),
  title: z.string().trim().min(2, "اكتب عنوان الحصة").max(150),
  lessonDate: z.string().min(4, "اختار تاريخ الحصة"),
  startTime: z.string().trim().min(2, "اكتب وقت البداية").max(20),
  endTime: z.string().trim().max(20).optional().nullable(),
  status: z.enum(["SCHEDULED", "ACTIVE", "COMPLETED", "CANCELLED"]).optional(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export const barcodeScanSchema = z.object({
  barcode: z.string().trim().min(2, "الباركود فاضي").max(80),
  lessonId: z.string().uuid("اختار الحصة النشطة الأول"),
  method: z.enum(["BARCODE_USB", "BARCODE_CAMERA", "MANUAL", "OFFLINE_SYNC"]).default("BARCODE_USB"),
  status: z.enum(["PRESENT", "LATE", "ABSENT", "EXCUSED"]).default("PRESENT"),
  allowCrossGroup: z.boolean().optional().default(false),
  notes: z.string().trim().max(300).optional(),
});

export const paymentSchema = z.object({
  studentId: z.string().uuid("اختار الطالب"),
  groupId: z.string().uuid().optional().nullable(),
  amountDue: z.coerce.number().int().min(1, "المبلغ المطلوب لازم يكون أكبر من صفر").max(500000),
  amountPaid: z.coerce.number().int().min(0, "المبلغ المدفوع غير صحيح").max(500000),
  billingMonth: z.string().regex(/^\d{4}-\d{2}$/, "صيغة الشهر لازم تكون YYYY-MM"),
  paymentMethod: z.enum(["CASH", "VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER"]).default("CASH"),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const examSchema = z.object({
  groupId: z.string().uuid("اختار المجموعة"),
  title: z.string().trim().min(2, "اكتب عنوان الامتحان").max(150),
  examDate: z.string().min(4, "اختار تاريخ الامتحان"),
  maxScore: z.coerce.number().positive("الدرجة النهائية لازم تكون أكبر من صفر").max(10000),
  passingScore: z.coerce.number().min(0).max(10000).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const examGradesBatchSchema = z.object({
  grades: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        score: z.coerce.number().min(0, "الدرجة مينفعش تكون بالسالب"),
        notes: z.string().trim().max(300).optional().nullable(),
      })
    )
    .min(1, "ضيف درجة طالب واحد على الأقل"),
});

export const packageUpdateSchema = z.object({
  nameAr: z.string().trim().min(2).max(100).optional(),
  descriptionAr: z.string().trim().max(400).optional().nullable(),
  priceEgp: z.coerce.number().int().min(0).max(1000000),
  durationDays: z.coerce.number().int().min(1).max(3650),
  maxDevices: z.coerce.number().int().min(1).max(500),
  maxStudents: z.coerce.number().int().min(1).max(100000),
  isActive: z.boolean().optional(),
  featureKeys: z.array(z.string()).optional(),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, "اكتب عنوان الإعلان").max(150),
  description: z.string().trim().min(5, "اكتب تفاصيل الإعلان").max(2000),
  imageFileId: z.string().uuid().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  priceEgp: z.coerce.number().int().min(0).max(1000000).optional().nullable(),
  ctaLabel: z.string().trim().min(2).max(80).default("اطلب الميزة دلوقتي"),
  targetAudience: z.enum([
    "ALL_TEACHERS",
    "SELECTED_TEACHERS",
    "BASIC_TEACHERS",
    "PRO_TEACHERS",
    "PREMIUM_TEACHERS",
    "WITHOUT_ADDON",
  ]),
  targetTeacherIds: z.array(z.string().uuid()).optional().nullable(),
  targetAddonKey: z.string().trim().max(100).optional().nullable(),
  status: z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "ARCHIVED"]).default("PUBLISHED"),
  scheduledFor: z.string().optional().nullable(),
  expiresAt: z.string().optional().nullable(),
});

export const addOnRequestSchema = z.object({
  announcementId: z.string().uuid().optional().nullable(),
  featureKey: z.string().trim().max(100).optional().nullable(),
  title: z.string().trim().min(2).max(150).optional(),
  teacherNote: z.string().trim().max(600).optional().nullable(),
});

export const syncBatchSchema = z.object({
  deviceFingerprint: z.string().trim().min(2).max(120),
  deviceName: z.string().trim().max(120).optional(),
  lastSyncedAt: z.string().optional().nullable(),
  operations: z.array(
    z.object({
      operationId: z.string().uuid("operationId لازم يكون UUID صحيح"),
      entityType: z.enum(["student", "attendance", "payment", "exam_result"]),
      entityId: z.string().uuid("entityId لازم يكون UUID صحيح"),
      action: z.enum(["CREATE", "UPDATE", "DELETE"]),
      clientTimestamp: z.string(),
      payload: z.record(z.string(), z.unknown()),
    })
  ),
});
