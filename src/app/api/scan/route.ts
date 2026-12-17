import { NextResponse } from "next/server";
import { classifyWasteOnServer } from "@/lib/server/classifier";
import { mutateDb } from "@/lib/server/db";

export async function POST(request: Request) {
  const body = (await request.json()) as {
    clientId?: string;
    sampleId?: string;
    fileName?: string;
    customImageUrl?: string;
  };

  const { scan: classified, engine } = await classifyWasteOnServer(body);
  const scan = body.clientId ? { ...classified, id: body.clientId } : classified;

  await mutateDb((db) => ({
    db: {
      ...db,
      scans: [scan, ...db.scans.filter((s) => s.id !== scan.id)].slice(0, 25),
      activeScanId: scan.id,
    },
    result: scan,
  }));

  return NextResponse.json({ scan, engine }, { status: 201 });
}
