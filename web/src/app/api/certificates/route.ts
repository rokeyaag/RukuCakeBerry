import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { CertificateCategory } from "@/lib/types";
import { requireOwnerSession } from "@/server/auth";
import {
  createCertificate,
  deleteCertificate,
  listCertificates,
} from "@/server/db";

const createCertSchema = z.object({
  titleBn: z.string().min(2),
  titleEn: z.string().optional(),
  issuerBn: z.string().min(2),
  issuerEn: z.string().optional(),
  certificateNo: z.string().optional(),
  issuedDate: z.string().optional(),
  category: z
    .enum(["food-safety", "training", "business-license", "award"])
    .default("training"),
  descriptionBn: z.string().optional(),
  descriptionEn: z.string().optional(),
  imageUrl: z.string().optional(),
});

function sanitizeExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  return [".jpg", ".jpeg", ".png", ".webp"].includes(ext) ? ext : ".jpg";
}

export async function GET() {
  const certificates = listCertificates();
  return NextResponse.json({
    certificates,
    count: certificates.length,
  });
}

export async function POST(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    let rawPayload: Record<string, unknown> = {};
    let uploadedImageUrl: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const fileEntry = formData.get("image");
      if (fileEntry && fileEntry instanceof File && fileEntry.size > 0) {
        const buffer = Buffer.from(await fileEntry.arrayBuffer());
        const ext = sanitizeExt(fileEntry.name || "certificate.jpg");
        const filename = `cert-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}${ext}`;
        const certDir = path.join(process.cwd(), "public", "certificates");
        mkdirSync(certDir, { recursive: true });
        writeFileSync(path.join(certDir, filename), buffer);
        uploadedImageUrl = `/certificates/${filename}`;
      }
      rawPayload = {
        titleBn: String(formData.get("titleBn") ?? ""),
        titleEn: String(formData.get("titleEn") ?? ""),
        issuerBn: String(formData.get("issuerBn") ?? ""),
        issuerEn: String(formData.get("issuerEn") ?? ""),
        certificateNo: String(formData.get("certificateNo") ?? ""),
        issuedDate: String(formData.get("issuedDate") ?? ""),
        category: String(formData.get("category") ?? "training"),
        descriptionBn: String(formData.get("descriptionBn") ?? ""),
        descriptionEn: String(formData.get("descriptionEn") ?? ""),
        imageUrl: uploadedImageUrl,
      };
    } else {
      rawPayload = (await request.json()) as Record<string, unknown>;
    }

    const parsed = createCertSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid certificate details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const certificate = createCertificate({
      titleBn: parsed.data.titleBn,
      titleEn: parsed.data.titleEn,
      issuerBn: parsed.data.issuerBn,
      issuerEn: parsed.data.issuerEn,
      certificateNo: parsed.data.certificateNo,
      issuedDate: parsed.data.issuedDate,
      category: parsed.data.category as CertificateCategory,
      descriptionBn: parsed.data.descriptionBn,
      descriptionEn: parsed.data.descriptionEn,
      imageUrl: uploadedImageUrl ?? parsed.data.imageUrl ?? null,
    });

    return NextResponse.json({ certificate }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not save certificate",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = requireOwnerSession(request);
  if ("response" in auth) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    let id = searchParams.get("id") ?? "";
    if (!id) {
      const body = (await request.json().catch(() => ({}))) as { id?: string };
      id = body.id ?? "";
    }
    if (!id) {
      return NextResponse.json(
        { error: "Certificate ID is required" },
        { status: 400 }
      );
    }

    const removed = deleteCertificate(id);
    if (!removed) {
      return NextResponse.json(
        { error: "Certificate not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, id });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Could not delete certificate",
      },
      { status: 500 }
    );
  }
}
