import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Direct uploads are performed through the authenticated storage client." },
    { status: 410 },
  );
}
