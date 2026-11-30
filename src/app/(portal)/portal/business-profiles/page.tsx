import React from "react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import BusinessProfilesClient, {
  type BusinessProfileView,
} from "./BusinessProfilesClient";

export const dynamic = "force-dynamic";

function parseBranches(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export default async function BusinessProfilesPage() {
  const session = await requireUser();

  const profiles = session.clientId
    ? await prisma.businessProfile.findMany({
        where: { clientId: session.clientId },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      })
    : [];

  const profileViews: BusinessProfileView[] = profiles.map((profile) => ({
    id: profile.id,
    name: profile.name,
    category: profile.category,
    location: profile.location,
    branches: parseBranches(profile.branchesJson),
    isPrimary: profile.isPrimary,
    status: profile.status,
  }));

  return (
    <BusinessProfilesClient
      profiles={profileViews}
      used={profileViews.length}
      isOwner={session.orgRole === "OWNER" || session.role === "ADMIN"}
    />
  );
}
