import { NextRequest, NextResponse } from "next/server";
import { consumeVerificationToken } from "@/lib/email-verification";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const result = await consumeVerificationToken(token);

  return NextResponse.redirect(new URL(`/verify-email?status=${result.status}`, req.url));
}
