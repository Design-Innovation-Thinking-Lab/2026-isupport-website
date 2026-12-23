import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import OnboardingForm from "./OnboardingForm";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const userId = parseInt(session.user.id);
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { profile: true },
  });
  if (!user) redirect("/login");

  return (
    <div style={{ maxWidth: "560px", margin: "3rem auto", padding: "0 1rem" }}>
      <OnboardingForm
        userType={user.userType}
        caregiverType={user.caregiverType}
        initialProfile={user.profile ?? null}
      />
    </div>
  );
}
