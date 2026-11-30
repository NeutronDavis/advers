import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { landingPathForContext } from "@/lib/session-context";
import { prisma } from "@/lib/prisma";
import type { AuthSessionUser, SessionContext } from "@/lib/types/dto";

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

/**
 * @deprecated Use `getSession()` from `@/lib/session` directly. Kept as a
 * compatibility wrapper while older screens are migrated.
 */
export async function getAuthSession(): Promise<AuthSessionUser | null> {
  return getSession();
}

export async function requireUser(): Promise<AuthSessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireStaff(): Promise<AuthSessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN" && session.role !== "STAFF") {
    redirect("/portal/dashboard");
  }
  return session;
}

export async function requireAdmin(): Promise<AuthSessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") {
    redirect("/admin");
  }
  return session;
}

export async function requireClient(): Promise<AuthSessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/**
 * Authorizes the active experience for a route or server action.
 *
 * This is the deny-by-default guard described in ADR-0004. Prefer it over
 * checking `role` directly for any route that belongs to one experience.
 */
export async function requireContext(
  context: SessionContext
): Promise<AuthSessionUser> {
  const session = await getSession();
  if (!session) redirect("/login");

  if (context === "ADMIN") {
    if (session.role !== "ADMIN" && session.role !== "STAFF") {
      redirect(landingPathForContext(session.context));
    }
    return session;
  }

  if (session.context !== context) {
    redirect(landingPathForContext(session.context));
  }

  if (context === "BOOSTER" && !session.boosterProfileId) {
    redirect("/booster/profile/edit");
  }

  if (context === "USER" && !session.clientId) {
    redirect("/portal/dashboard");
  }

  return session;
}

export async function requireBooster(): Promise<AuthSessionUser> {
  return requireContext("BOOSTER");
}

export function landingPathForRole(
  role: AuthSessionUser["role"]
): string {
  if (role === "ADMIN" || role === "STAFF") return "/admin";
  return "/portal/dashboard";
}

/**
 * Client landing path. ADVERS has no subscription tiers, so clients always
 * land on the dashboard. Users without a client account but with a Booster
 * profile are routed to the Booster experience.
 */
export async function landingPathForAuthenticatedUser(user: {
  id: string;
  role: AuthSessionUser["role"];
  clientId: string | null;
  profileCompleteAt: Date | null;
}): Promise<string> {
  if (user.role === "ADMIN" || user.role === "STAFF") return "/admin";

  if (!user.clientId) {
    const boosterProfile = await prisma.boosterProfile.findUnique({
      where: { userId: user.id },
      select: { id: true },
    });
    return boosterProfile ? "/booster" : "/portal/dashboard";
  }

  return "/portal/dashboard";
}
