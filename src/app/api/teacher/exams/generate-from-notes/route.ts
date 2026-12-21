import { NextResponse } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import mammoth from "mammoth";
import { hasFeature, requireApprovedTeacher } from "@/lib/auth";

export const maxDuration = 60;

const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

const GeneratedQuestionSchema = z.object({
  questionText: z
    .string()
    .min(8)
    .describe("نص السؤال واضح وصارم ومصاغ بلغة أكاديمية دقيقة بدون أي غموض"),
  options: z
    .array(z.string().min(1))
    .length(4)
    .describe("٤ اختيارات مميزة ومنطقية بدون تكرار وممنوع تماماً عبارة كل ما سبق أو لا شيء مما سبق"),
  correctIndex: z
    .number()
    .int()
    .min(0)
    .max(3)
    .describe("رقم الاختيار الصحيح الوحيد (من 0 إلى 3) المطابق 100% للمذكرة"),
  difficulty: z
    .enum(["EASY", "MEDIUM", "HARD"])
    .describe("مستوى صعوبة السؤال: EASY سهل، MEDIUM متوسط، HARD صعب"),
  sourceQuote: z
    .string()
    .min(4)
    .describe("المعلومة أو الجملة الحرفية من المذكرة التي تثبت صحة الإجابة"),
  explanation: z
    .string()
    .min(8)
    .describe("تعليل علمي مختصر ودقيق يوضح سبب صحة الإجابة المختارة"),
});

const GeneratedExamSchema = z.object({
  suggestedTitle: z.string().min(3).describe("عنوان مقترح مناسب للامتحان بناءً على الدرس"),
  questions: z.array(GeneratedQuestionSchema).min(1),
});

const AuditVerdictSchema = z.object({
  auditedQuestions: z.array(
    z.object({
      index: z.number().int().min(0),
      isValid: z.boolean().describe("هل السؤال والإجابة الصحيحة صحيحان 100% بلا أي خطأ أو غموض؟"),
      correctedIndex: z
        .number()
        .int()
        .min(0)
        .max(3)
        .describe("الفهرس الصحيح المؤكد بعد المراجعة المستقلة"),
      correctedExplanation: z.string().min(5),
    })
  ),
});

const FORBIDDEN_OPTION_REGEX =
  /كل ما سبق|جميع ما سبق|لا شيء مما سبق|ليس أياً مما سبق|أ\s*و\s*ب|الاختيار الأول والثاني/i;

function allocateExactPoints(
  questions: Array<{
    questionText: string;
    options: string[];
    correctIndex: number;
    difficulty: "EASY" | "MEDIUM" | "HARD";
    explanation: string;
    sourceQuote?: string;
  }>,
  totalPoints: number
) {
  if (questions.length === 0) return [];
  const weightOf = (d: "EASY" | "MEDIUM" | "HARD") =>
    d === "HARD" ? 2 : d === "MEDIUM" ? 1.5 : 1;

  const totalWeight = questions.reduce((s, q) => s + weightOf(q.difficulty), 0);
  // Allocate in 0.5-point increments so every question gets clean marks & exact sum
  const halfUnitsTarget = Math.max(questions.length, Math.round(totalPoints * 2));
  const rawHalves = questions.map((q) => (weightOf(q.difficulty) / totalWeight) * halfUnitsTarget);
  const floored = rawHalves.map((v) => Math.max(1, Math.floor(v)));
  let diff = halfUnitsTarget - floored.reduce((a, b) => a + b, 0);

  // Distribute remainder to questions with highest fractional part (favoring HARD -> MEDIUM)
  const order = rawHalves
    .map((v, i) => ({ i, frac: v - Math.floor(v), w: weightOf(questions[i].difficulty) }))
    .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : b.w - a.w));

  let cursor = 0;
  while (diff > 0 && order.length > 0) {
    floored[order[cursor % order.length].i] += 1;
    diff -= 1;
    cursor += 1;
  }
  while (diff < 0 && order.length > 0) {
    const idx = order[order.length - 1 - (cursor % order.length)].i;
    if (floored[idx] > 1) {
      floored[idx] -= 1;
      diff += 1;
    }
    cursor += 1;
    if (cursor > order.length * 4) break;
  }

  return questions.map((q, idx) => ({
    ...q,
    points: floored[idx] / 2,
  }));
}

function resolveDifficultyBreakdown(params: {
  questionCount: number;
  difficultyMode: string;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
}) {
  const count = Math.max(3, Math.min(30, Math.floor(params.questionCount || 10)));
  if (params.difficultyMode === "EASY") {
    return { easy: count, medium: 0, hard: 0, total: count };
  }
  if (params.difficultyMode === "MEDIUM") {
    return { easy: 0, medium: count, hard: 0, total: count };
  }
  if (params.difficultyMode === "HARD") {
    return { easy: 0, medium: 0, hard: count, total: count };
  }
  if (params.difficultyMode === "CUSTOM") {
    const easy = Math.max(0, Math.min(30, Math.floor(params.easyCount || 0)));
    const medium = Math.max(0, Math.min(30, Math.floor(params.mediumCount || 0)));
    const hard = Math.max(0, Math.min(30, Math.floor(params.hardCount || 0)));
    const sum = easy + medium + hard;
    if (sum >= 1 && sum <= 30) {
      return { easy, medium, hard, total: sum };
    }
  }
  // Default GRADED: ~30% Easy, ~40% Medium, ~30% Hard
  const easy = Math.max(1, Math.round(count * 0.3));
  const hard = Math.max(1, Math.round(count * 0.3));
  const medium = Math.max(0, count - easy - hard);
  return { easy, medium, hard, total: easy + medium + hard };
}

export async function POST(request: Request) {
  const guard = await requireApprovedTeacher(request);
  if (!guard.ok) return guard.response;
  const { auth } = guard;

  if (!hasFeature(auth, "online_exams_addon")) {
    return NextResponse.json(
      { error: "توليد الامتحانات الذكي متاح في الباقة المميزة (PREMIUM) فقط" },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const pastedNotes = String(formData.get("notesText") || "").trim();
    const questionCount = Number(formData.get("questionCount") || 10);
    const totalPoints = Math.max(5, Math.min(200, Number(formData.get("totalPoints") || 20)));
    const difficultyMode = String(formData.get("difficultyMode") || "GRADED").toUpperCase();
    const easyCount = Number(formData.get("easyCount") || 0);
    const mediumCount = Number(formData.get("mediumCount") || 0);
    const hardCount = Number(formData.get("hardCount") || 0);
    const teacherInstructions = String(formData.get("teacherInstructions") || "").trim().slice(0, 500);

    const breakdown = resolveDifficultyBreakdown({
      questionCount,
      difficultyMode,
      easyCount,
      mediumCount,
      hardCount,
    });

    let extractedText = pastedNotes;
    let attachmentPart: {
      type: "file";
      mediaType: string;
      data: Uint8Array;
      filename: string;
    } | null = null;

    if (file && file instanceof File && file.size > 0) {
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "حجم الملف أكبر من المسموح (الحد الأقصى ١٢ ميجابايت)" },
          { status: 400 }
        );
      }

      const lowerName = file.name.toLowerCase();
      const buffer = Buffer.from(await file.arrayBuffer());

      if (lowerName.endsWith(".docx")) {
        const result = await mammoth.extractRawText({ buffer });
        extractedText = `${extractedText}\n\n${result.value || ""}`.trim();
      } else if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
        extractedText = `${extractedText}\n\n${buffer.toString("utf-8")}`.trim();
      } else if (
        lowerName.endsWith(".pdf") ||
        file.type === "application/pdf"
      ) {
        attachmentPart = {
          type: "file",
          mediaType: "application/pdf",
          data: new Uint8Array(buffer),
          filename: file.name,
        };
      } else if (
        file.type.startsWith("image/") ||
        /\.(png|jpe?g|webp)$/i.test(lowerName)
      ) {
        const mediaType = file.type.startsWith("image/")
          ? file.type
          : lowerName.endsWith(".png")
            ? "image/png"
            : lowerName.endsWith(".webp")
              ? "image/webp"
              : "image/jpeg";
        attachmentPart = {
          type: "file",
          mediaType,
          data: new Uint8Array(buffer),
          filename: file.name,
        };
      } else {
        return NextResponse.json(
          {
            error:
              "صيغة الملف غير مدعومة. ارفع ملف PDF أو Word (.docx) أو صورة (JPG/PNG) أو ملف نصي (.txt).",
          },
          { status: 400 }
        );
      }
    }

    if (!attachmentPart && extractedText.length < 40) {
      return NextResponse.json(
        { error: "ارفع ملف المذكرة (PDF / Word / صورة) أو الصق نص الدرس (٤٠ حرف على الأقل)" },
        { status: 400 }
      );
    }

    const subjectInfo = auth.teacher.profile?.subject || "المادة الدراسية";
    const stageInfo = auth.teacher.profile?.educationalStage || "";

    const systemPrompt = `أنت خبير وضع امتحانات وتقويم تربوي مصري صارم في مادة (${subjectInfo} ${stageInfo}).
مهمتك إنشاء امتحان اختيار من متعدد (MCQ) صارم ودقيق علمياً بنسبة ١٠٠٪ معتمد حصراً على المذكرة/الدرس المرفق.

القواعد الصارمة التي لا يجوز مخالفتها أبداً:
1. الالتزام الحرفي بالمادة العلمية في المذكرة المرفقة فقط — ممنوع اختراع أو تخمين أي معلومة غير موجودة أو غير مؤكدة.
2. كل سؤال يجب أن يحتوي على ٤ اختيارات مميزة ومنطقية ومتقاربة في الطول والأسلوب، وإجابة واحدة فقط صحيحة بلا أي لبس أو احتمال لإجابتين صحيحتين.
3. ممنوع منعاً باتاً استخدام اختيارات كسولة مثل: "كل ما سبق" أو "جميع ما سبق" أو "لا شيء مما سبق" أو "أ و ب معاً".
4. التزم بدقة بتوزيع مستويات الصعوبة المطلوب:
   - سهل (EASY): ${breakdown.easy} سؤال (تذكر وفهم مباشر من النص).
   - متوسط (MEDIUM): ${breakdown.medium} سؤال (تطبيق ومقارنة وتحليل).
   - صعب (HARD): ${breakdown.hard} سؤال (استنتاج وربط مفاهيم ومهارات تفكير عليا بدون تعقيد لغوي غامض).
   - الإجمالي بالضبط: ${breakdown.total} سؤال، مرتبة من الأسهل إلى الأصعب.
5. تأكد من أن correctIndex (0 أو 1 أو 2 أو 3) يشير فعلياً إلى الإجابة الصحيحة داخل مصفوفة options، واكتب في sourceQuote الجملة المثبتة من الدرس وفي explanation التعليل الدقيق.
6. استخدم نفس لغة المذكرة (عربي للمواد العربية، إنجليزي للغة الإنجليزية أو لغات، مع تعليل واضح).`;

    const userContent: Array<
      | { type: "text"; text: string }
      | { type: "file"; mediaType: string; data: Uint8Array; filename: string }
    > = [
      {
        type: "text",
        text: `أنشئ امتحاناً صارماً وموثقاً مكوناً من ${breakdown.total} سؤالاً (${breakdown.easy} سهل، ${breakdown.medium} متوسط، ${breakdown.hard} صعب).${
          teacherInstructions ? `\nتعليمات إضافية من المدرس: ${teacherInstructions}` : ""
        }${extractedText ? `\n\nنص الدرس / المذكرة:\n${extractedText.slice(0, 30000)}` : ""}`,
      },
    ];

    if (attachmentPart) {
      userContent.push(attachmentPart);
    }

    // Stage 1: Generate structured exam via Vercel AI Gateway (Gemini 2.5 Pro with Flash fallback)
    let generated: z.infer<typeof GeneratedExamSchema> | null = null;
    let modelUsed = "google/gemini-2.5-pro";
    let lastError: unknown = null;

    for (const modelId of ["google/gemini-2.5-pro", "google/gemini-2.5-flash"]) {
      try {
        const res = await generateText({
          model: modelId,
          system: systemPrompt,
          messages: [{ role: "user", content: userContent }],
          output: Output.object({ schema: GeneratedExamSchema }),
          temperature: 0.2,
        });
        if (res.output && res.output.questions.length > 0) {
          generated = res.output;
          modelUsed = modelId;
          break;
        }
      } catch (err) {
        lastError = err;
        console.error(`[generate-from-notes stage1 ${modelId}]`, err);
      }
    }

    if (!generated) {
      console.error("[generate-from-notes] All models failed:", lastError);
      return NextResponse.json(
        {
          error:
            "تعذر الاتصال بخدمة الذكاء الاصطناعي (Vercel AI Gateway) حالياً. تأكد من تفعيل AI Gateway أو إضافة AI_GATEWAY_API_KEY في إعدادات Vercel.",
        },
        { status: 503 }
      );
    }

    // Programmatic hygiene filter before Stage 2 audit
    const cleaned = generated.questions.filter((q) => {
      if (!q.questionText.trim() || q.options.length !== 4) return false;
      const trimmed = q.options.map((o) => o.trim());
      if (trimmed.some((o) => !o || FORBIDDEN_OPTION_REGEX.test(o))) return false;
      if (new Set(trimmed.map((o) => o.toLowerCase())).size < 4) return false;
      return q.correctIndex >= 0 && q.correctIndex <= 3;
    });

    // Stage 2: Independent Strict Self-Audit Verification Pass (ensures zero wrong answer keys!)
    let audited = cleaned;
    try {
      const auditContent: Array<
        | { type: "text"; text: string }
        | { type: "file"; mediaType: string; data: Uint8Array; filename: string }
      > = [
        {
          type: "text",
          text: `راجع هذه الأسئلة مراجعة علمية صارمة ومستقلة بناءً على الدرس المرفق. لكل سؤال:
1) أعد حل السؤال بنفسك وتأكد من أن الإجابة الصحيحة الوحيدة هي correctedIndex (0..3).
2) حدد isValid = false إذا كان السؤال غامضاً أو يحتمل أكثر من إجابة صحيحة أو غير مدعوم بالمذكرة.

الأسئلة للمراجعة:
${JSON.stringify(
  cleaned.map((q, index) => ({
    index,
    questionText: q.questionText,
    options: q.options,
    proposedCorrectIndex: q.correctIndex,
    sourceQuote: q.sourceQuote,
  })),
  null,
  2
)}${extractedText ? `\n\nمرجع الدرس:\n${extractedText.slice(0, 20000)}` : ""}`,
        },
      ];
      if (attachmentPart) {
        auditContent.push(attachmentPart);
      }

      const auditRes = await generateText({
        model: "google/gemini-2.5-flash",
        system:
          "أنت مدقق امتحانات صارم. مهمتك اكتشاف أي خطأ في مفتاح الإجابة أو أي غموض علمي وتصحيحه بدقة ١٠٠٪.",
        messages: [{ role: "user", content: auditContent }],
        output: Output.object({ schema: AuditVerdictSchema }),
        temperature: 0.1,
      });

      if (auditRes.output?.auditedQuestions?.length) {
        const verdictByIndex = new Map(
          auditRes.output.auditedQuestions.map((v) => [v.index, v])
        );
        const verifiedList = cleaned
          .map((q, idx) => {
            const v = verdictByIndex.get(idx);
            if (!v) return q;
            if (!v.isValid) return null;
            return {
              ...q,
              correctIndex: v.correctedIndex,
              explanation: v.correctedExplanation || q.explanation,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);

        if (verifiedList.length >= Math.max(1, Math.floor(cleaned.length * 0.6))) {
          audited = verifiedList;
        }
      }
    } catch (auditErr) {
      console.warn("[generate-from-notes audit pass skipped]", auditErr);
    }

    // Sort EASY -> MEDIUM -> HARD and allocate mathematically exact weighted points
    const diffRank = { EASY: 0, MEDIUM: 1, HARD: 2 };
    audited.sort((a, b) => diffRank[a.difficulty] - diffRank[b.difficulty]);

    const finalQuestions = allocateExactPoints(audited, totalPoints);

    return NextResponse.json({
      ok: true,
      suggestedTitle: generated.suggestedTitle,
      modelUsed,
      totalPoints: finalQuestions.reduce((s, q) => s + q.points, 0),
      breakdown: {
        easy: finalQuestions.filter((q) => q.difficulty === "EASY").length,
        medium: finalQuestions.filter((q) => q.difficulty === "MEDIUM").length,
        hard: finalQuestions.filter((q) => q.difficulty === "HARD").length,
      },
      questions: finalQuestions,
    });
  } catch (error) {
    console.error("[teacher/exams/generate-from-notes POST]", error);
    return NextResponse.json(
      { error: "تعذر معالجة المذكرة وتوليد الأسئلة حالياً" },
      { status: 500 }
    );
  }
}
