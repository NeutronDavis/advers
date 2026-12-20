import React from "react";
import { requireAdmin } from "@/lib/auth";
import { getAdminRadioData } from "@/server/data/radio";
import RadioAdminClient from "./RadioAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminRadioPage() {
  await requireAdmin();
  const data = await getAdminRadioData();
  return <RadioAdminClient initialData={data} />;
}
