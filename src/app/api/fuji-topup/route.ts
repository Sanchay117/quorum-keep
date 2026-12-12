import { NextRequest, NextResponse } from "next/server";
import { executeFujiSandboxBatch, getFujiDemoStatus, type FujiDemoItemInput } from "@/lib/pchain-fuji";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getFujiDemoStatus();
  return NextResponse.json(status);
}

export async function POST(request: NextRequest) {
  let body: { items?: FujiDemoItemInput[] };
  try {
    body = (await request.json()) as { items?: FujiDemoItemInput[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const result = await executeFujiSandboxBatch(body.items ?? []);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fuji sandbox execution failed" },
      { status: 400 },
    );
  }
}
