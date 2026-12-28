import React from "react";
import { requireStaff } from "@/lib/auth";
import { getCampaignMediaForCleanup } from "@/server/data/admin-media";
import InventoryClient from "./InventoryClient";

export const dynamic = "force-dynamic";

export default async function MediaInventoryPage() {
  await requireStaff();
  const data = await getCampaignMediaForCleanup();
  return <InventoryClient data={data} />;
}
