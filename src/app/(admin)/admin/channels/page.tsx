import React from "react";
import { requireStaff } from "@/lib/auth";
import { getAdminChannelsData } from "@/server/data/admin-channels";
import AdminChannelsClient from "./AdminChannelsClient";

export const dynamic = "force-dynamic";

export default async function AdminChannelsPage() {
  await requireStaff();
  const data = await getAdminChannelsData();
  return <AdminChannelsClient data={data} />;
}
