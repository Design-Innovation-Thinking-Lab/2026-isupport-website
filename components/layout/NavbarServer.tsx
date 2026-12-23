import { db } from "@/lib/db";
import Navbar from "./Navbar";

export default async function NavbarServer({ userId }: { userId: number | null }) {
  const dbUser = userId
    ? await db.user.findUnique({ where: { id: userId } }).catch(() => null)
    : null;

  const navUser = dbUser
    ? {
        emailAddress: dbUser.emailAddress,
        phoneNumber: dbUser.phoneNumber,
        isAdmin: dbUser.isAdmin ?? false,
        isResearchStaff: dbUser.isResearchStaff ?? false,
      }
    : null;

  return <Navbar user={navUser} />;
}
