import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getSessionUser } from "@/lib/access";
import { getVolunteerSession } from "@/lib/portalAuth";

export const runtime = "nodejs";

// Vercel serverless request bodies are capped at ~4.5 MB.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/**
 * Serverless platforms (Vercel, Netlify, AWS Lambda) have a read-only
 * filesystem, so files cannot be persisted under /public/uploads.
 * On those platforms we return an inline base64 data URL that is stored
 * directly in PostgreSQL text columns (media_assets.url, donors.picture_url, ...).
 */
function isReadOnlyServerless(): boolean {
  return Boolean(
    process.env.VERCEL ||
      process.env.NETLIFY ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.UPLOAD_MODE === "inline"
  );
}

function toDataUrl(bytes: Uint8Array, mimeType: string): string {
  const base64 = Buffer.from(bytes).toString("base64");
  return `data:${mimeType || "application/octet-stream"};base64,${base64}`;
}

export async function POST(req: NextRequest) {
  const erpUser = await getSessionUser();
  const volUser = await getVolunteerSession();
  if (!erpUser && !volUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      return NextResponse.json(
        { error: "Only image and video files are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File is too large. Maximum allowed size is 4 MB." },
        { status: 413 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const mediaType = file.type.startsWith("video/") ? "video" : "image";

    if (isReadOnlyServerless()) {
      return NextResponse.json({
        url: toDataUrl(bytes, file.type),
        fileName: file.name,
        mediaType,
        storage: "inline",
      });
    }

    const baseName = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_");
    const safeName = `${Date.now()}-${baseName}`;
    const uploadDir = path.resolve(process.cwd(), "public", "uploads");
    const targetPath = path.resolve(uploadDir, safeName);
    if (!targetPath.startsWith(uploadDir + path.sep)) {
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }

    try {
      await mkdir(uploadDir, { recursive: true });
      await writeFile(targetPath, bytes);
    } catch (fsErr) {
      // Fallback when the host filesystem is unexpectedly read-only (EROFS/EACCES)
      console.warn("Disk upload unavailable, using inline storage:", fsErr);
      return NextResponse.json({
        url: toDataUrl(bytes, file.type),
        fileName: file.name,
        mediaType,
        storage: "inline",
      });
    }

    return NextResponse.json({
      url: `/uploads/${safeName}`,
      fileName: file.name,
      mediaType,
      storage: "disk",
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
