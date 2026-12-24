/**
 * Minimal clean-slate seed: core demo users (+ their client records) and the
 * radio adverts catalogue (stations, categories, options, time slots, rates,
 * surcharges, discounts, tax settings). No billboards, campaigns, boosters,
 * marketplace, invoices or other demo data.
 *
 * Usage: npm run seed:users-radio
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedRadioAdverts } from "./seed-radio-adverts";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log("🌱 Seeding core users and radio catalogue...");

  const passwordHash = await bcrypt.hash("password123", 10);
  const legalAcceptance = {
    termsAcceptedAt: new Date(),
    termsVersion: "1.0",
    privacyAcceptedAt: new Date(),
    privacyVersion: "1.0",
  };

  // Client organizations required by the advertiser accounts.
  const clientAdebayo = await prisma.client.upsert({
    where: { id: "client-adebayo-01" },
    update: {},
    create: {
      id: "client-adebayo-01",
      name: "Adebayo Holdings Limited",
      industry: "Real Estate, Consumer Goods & Logistics",
      address: "14 Ahmadu Bello Way, Victoria Island, Lagos & GRA, Port Harcourt",
      notes: "Key enterprise advertiser across DOOH billboards and FM radio channels.",
    },
  });

  const clientNew = await prisma.client.upsert({
    where: { id: "client-new-04" },
    update: {},
    create: {
      id: "client-new-04",
      name: "Chika Okafor Studio",
      industry: "Creative Services",
      address: "Yaba, Lagos",
      notes: "New advertiser account created at signup.",
    },
  });

  // Core platform users. Password for all demo accounts: password123
  const users: Array<{
    id: string;
    email: string;
    name: string;
    phone: string;
    role: "ADMIN" | "STAFF" | "CLIENT";
    orgRole: "OWNER" | "MEMBER";
    status: "ACTIVE" | "UNVERIFIED";
    source: string;
    clientId?: string;
    profileCompleteAt: Date;
  }> = [
    {
      id: "usr-admin-01",
      email: "admin@advers.ng",
      name: "Advers Chief Media Controller",
      phone: "+234 800 238377",
      role: "ADMIN",
      orgRole: "OWNER",
      status: "ACTIVE",
      source: "INTERNAL",
      profileCompleteAt: new Date(),
    },
    {
      id: "usr-staff-01",
      email: "staff@advers.ng",
      name: "Bisi Akande (Traffic Lead)",
      phone: "+234 802 111 2222",
      role: "STAFF",
      orgRole: "MEMBER",
      status: "ACTIVE",
      source: "INTERNAL",
      profileCompleteAt: new Date(),
    },
    {
      id: "usr-client-01",
      email: "client@advers.ng",
      name: "Olumide Adebayo",
      phone: "+234 803 123 4567",
      role: "CLIENT",
      orgRole: "OWNER",
      status: "ACTIVE",
      source: "ORGANIC",
      clientId: clientAdebayo.id,
      profileCompleteAt: new Date(),
    },
    {
      id: "usr-newclient-02",
      email: "newclient@advers.ng",
      name: "Chidi Okafor",
      phone: "+234 805 444 7788",
      role: "CLIENT",
      orgRole: "OWNER",
      status: "UNVERIFIED",
      source: "INVITATION",
      clientId: clientNew.id,
      profileCompleteAt: new Date(),
    },
    {
      id: "usr-team-01",
      email: "team@advers.ng",
      name: "Bisi Akande (Team Member)",
      phone: "+234 802 333 4455",
      role: "CLIENT",
      orgRole: "MEMBER",
      status: "ACTIVE",
      source: "INVITATION",
      clientId: clientAdebayo.id,
      profileCompleteAt: new Date(),
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        passwordHash,
        status: user.status,
        ...(user.clientId ? { clientId: user.clientId } : {}),
        ...legalAcceptance,
      },
      create: {
        ...user,
        passwordHash,
        ...legalAcceptance,
      },
    });
  }
  console.log(`👤 Seeded ${users.length} users.`);

  await seedRadioAdverts(prisma);

  console.log("✅ Users + radio catalogue seeding completed.");
}

main()
  .catch((error) => {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
