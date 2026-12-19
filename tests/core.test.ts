import { describe, expect, it } from "vitest";
import { detectActualMimeType } from "@/lib/blob";
import { registerTeacherSchema, barcodeScanSchema } from "@/lib/validations";
import {
  generateLicenseKey,
  generateReceiptNumber,
  generateStudentBarcode,
} from "@/lib/utils";
import {
  MemorySyncStore,
  enqueueOfflineOperation,
  synchronizeWithServer,
} from "@/lib/offline-sync";

describe("File Magic-Byte Validation", () => {
  it("detects valid JPEG, PNG, WebP, and PDF headers", () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const webp = Buffer.from("RIFF1234WEBPxxxx", "ascii");
    const pdf = Buffer.from("%PDF-1.7\n1 0 obj", "ascii");

    expect(detectActualMimeType(jpeg)).toBe("image/jpeg");
    expect(detectActualMimeType(png)).toBe("image/png");
    expect(detectActualMimeType(webp)).toBe("image/webp");
    expect(detectActualMimeType(pdf)).toBe("application/pdf");
  });

  it("rejects spoofed scripts or executable payloads disguised as images", () => {
    const fakeSvg = Buffer.from("<svg><script>alert(1)</script></svg>", "utf8");
    const fakeExe = Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00", "binary");

    expect(detectActualMimeType(fakeSvg)).toBeNull();
    expect(detectActualMimeType(fakeExe)).toBeNull();
  });
});

describe("Egyptian Arabic Validation Schemas & Generators", () => {
  it("validates teacher registration payload and rejects mismatched passwords", () => {
    const bad = registerTeacherSchema.safeParse({
      fullName: "أحمد علي",
      phone: "01012345678",
      email: "ahmed@example.com",
      password: "Password123",
      confirmPassword: "DifferentPassword",
      centerName: "سنتر النجاح",
      subject: "الفيزياء",
      educationalStage: "المرحلة الثانوية",
      governorate: "القاهرة",
      city: "مدينة نصر",
      centerAddress: "شارع مصطفى النحاس",
    });
    expect(bad.success).toBe(false);

    const good = registerTeacherSchema.safeParse({
      fullName: "أحمد علي",
      phone: "01012345678",
      email: "ahmed@example.com",
      password: "Password123",
      confirmPassword: "Password123",
      centerName: "سنتر النجاح",
      subject: "الفيزياء",
      educationalStage: "المرحلة الثانوية",
      governorate: "القاهرة",
      city: "مدينة نصر",
      centerAddress: "شارع مصطفى النحاس",
    });
    expect(good.success).toBe(true);
  });

  it("generates properly formatted barcodes, receipts, and licenses", () => {
    expect(generateStudentBarcode()).toMatch(/^RWN-[A-F0-9]{8}$/);
    expect(generateReceiptNumber()).toMatch(/^RCP-\d{6}-\d{6}$/);
    expect(generateLicenseKey()).toMatch(/^RWN-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/);
  });

  it("validates Code 128 barcode scan payload", () => {
    const res = barcodeScanSchema.safeParse({
      barcode: "RWN-1234ABCD",
      lessonId: "11111111-1111-4111-8111-111111111111",
      method: "BARCODE_USB",
    });
    expect(res.success).toBe(true);
  });
});

describe("Offline Sync Safety Rules", () => {
  it("never deletes local pending operations when server sync fails", async () => {
    const store = new MemorySyncStore();
    await enqueueOfflineOperation(store, {
      entityType: "student",
      action: "CREATE",
      payload: { fullName: "طالب أوفلاين" },
    });

    const failingFetch = (async () =>
      new Response(JSON.stringify({ error: "انقطاع الشبكة" }), {
        status: 503,
      })) as unknown as typeof fetch;

    await expect(
      synchronizeWithServer({
        apiBaseUrl: "http://localhost:3000",
        bearerToken: "tok",
        deviceFingerprint: "win-1",
        store,
        fetchImpl: failingFetch,
      })
    ).rejects.toThrow();

    const pending = await store.getPendingOperations();
    expect(pending.length).toBe(1);
    expect(pending[0].retryCount).toBe(1);
  });
});
