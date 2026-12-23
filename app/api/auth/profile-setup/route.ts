import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await auth();
  const { searchParams } = req.nextUrl;
  const userType = searchParams.get("userType");
  const caregiverType = searchParams.get("caregiverType") || null;

  // No session: nothing was recorded, so send the visitor to sign in instead of
  // pretending the identity was saved.
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (userType) {
    const userId = parseInt(session.user.id);
    try {
      await db.user.update({
        where: { id: userId },
        data: {
          userType: userType as "medical_staff" | "general_public",
          caregiverType: caregiverType as "family_caregiver" | "non_caregiver" | null,
        },
      });
    } catch (error) {
      console.error("Failed to update user identity", { userId, error });
    }
  }

  return NextResponse.redirect(new URL("/", req.url));
}
