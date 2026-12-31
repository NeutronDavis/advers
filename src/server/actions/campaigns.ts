"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CampaignStatus, ChannelType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { canTransitionCampaign } from "@/lib/campaign-status";
import { notifyAdmins } from "@/lib/notifications";
import {
  billboardCreativeRule,
  validateBillboardQuote,
  withBillboardCreativeRules,
  type BillboardQuote,
} from "@/lib/billboard-pricing";
import { mapCampaignRecord } from "@/server/data/campaigns";
import { getChannelSpecFields } from "@/server/data/channel-specs";
import { enforceRateLimit } from "@/server/security/rate-limit";
import {
  parseChannelConfig,
  validateChannelSubmission,
  type ChannelAssetMeta,
} from "@/lib/channel-validation";
import type { Campaign } from "@/lib/types/campaign";

const OptionalDate = z
  .string()
  .optional()
  .transform((value) => (value ? new Date(value) : undefined))
  .refine((value) => !value || !Number.isNaN(value.getTime()), {
    message: "Enter a valid date.",
  });

const CreateCampaignSchema = z.object({
  name: z.string().min(2, "Campaign name is required."),
  channel: z.string().min(1, "Choose an advertising channel."),
  location: z.string().min(1, "Choose a target location."),
  budget: z.number().int().positive("Budget must be greater than zero."),
  duration: z.string().min(1, "Choose a campaign duration."),
  goal: z.string().min(1, "Choose a campaign objective."),
  businessProfileId: z.string().optional(),
  inventoryId: z.string().optional(),
  mediaSlotId: z.string().optional(),
  billingQuantity: z.number().int().positive().optional(),
  productService: z.string().optional(),
  targetAudience: z.string().optional(),
  startDate: OptionalDate,
  endDate: OptionalDate,
  contactName: z.string().optional(),
  contactEmail: z
    .string()
    .optional()
    .refine(
      (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter a valid contact email."
    ),
  contactPhone: z.string().optional(),
  creativeAssetUrl: z.string().optional(),
  creativeAssetType: z.string().optional(),
  channelConfigJson: z.string().optional(),
  mediaAssetIds: z.array(z.string()).max(20).optional(),
  notes: z.string().optional(),
});

const CHANNEL_MAP: Record<string, ChannelType> = {
  "Digital billboards": ChannelType.DIGITAL_BILLBOARD,
  "Digital billboards (DOOH)": ChannelType.DIGITAL_BILLBOARD,
  "Static billboards": ChannelType.STATIC_BILLBOARD,
  "Static billboards (OOH)": ChannelType.STATIC_BILLBOARD,
  "FM radio": ChannelType.FM_RADIO,
  "FM radio advertising": ChannelType.FM_RADIO,
  Television: ChannelType.TELEVISION,
  "Television advertising": ChannelType.TELEVISION,
  Newspapers: ChannelType.NEWSPAPER,
  "Newspapers & Press": ChannelType.NEWSPAPER,
  "Podcast advertising": ChannelType.PODCAST,
  AdBoosters: ChannelType.ADBOOSTERS,
  "Influencer marketplace": ChannelType.INFLUENCER,
  "Influencer Hub": ChannelType.INFLUENCER,
};

function resolveChannel(value: string): ChannelType {
  if (value.startsWith("Influencer:")) return ChannelType.INFLUENCER;
  return CHANNEL_MAP[value] || ChannelType.DIGITAL_BILLBOARD;
}

async function prepareChannelSubmission(input: {
  channel: ChannelType;
  channelConfigJson?: string;
  mediaAssetIds?: string[];
  ownerId: string;
  requireRequired: boolean;
}): Promise<
  | {
      ok: true;
      config: Record<string, string>;
      links: Array<{ assetId: string; fieldKey: string; sortOrder: number }>;
      primary: { url: string; mime: string } | null;
    }
  | { ok: false; error: string }
> {
  const fields = await getChannelSpecFields(input.channel);
  const validationFields = withBillboardCreativeRules(fields, input.channel);
  const billboardRule = billboardCreativeRule(input.channel);
  const config = parseChannelConfig(input.channelConfigJson);
  const fileFieldValues = fields
    .filter((field) => field.inputType === "FILE")
    .map((field) => config[field.key])
    .filter(Boolean);
  const ids = Array.from(
    new Set([...(input.mediaAssetIds ?? []), ...fileFieldValues])
  );

  const assets = ids.length
    ? await prisma.mediaAsset.findMany({
        where: { id: { in: ids }, ownerId: input.ownerId },
      })
    : [];
  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));
  const assetsByField: Record<string, ChannelAssetMeta> = {};

  for (const field of fields) {
    if (field.inputType !== "FILE") continue;
    const assetId = config[field.key];
    if (!assetId) continue;
    const asset = assetMap.get(assetId);
    if (!asset) continue;
    assetsByField[field.key] = {
      id: asset.id,
      kind: asset.kind,
      mime: asset.mime,
      bytes: asset.bytes,
      width: asset.width,
      height: asset.height,
      durationSec: asset.durationSec,
    };
  }

  if (billboardRule) {
    const fileFields = fields.filter((field) => field.inputType === "FILE");
    if (input.requireRequired && fileFields.length > 0) {
      const hasAllowedAsset = fileFields.some((field) => {
        const asset = assetsByField[field.key];
        return Boolean(
          asset &&
            (billboardRule.allowedKinds as string[]).includes(asset.kind)
        );
      });
      if (!hasAllowedAsset) {
        return {
          ok: false,
          error:
            input.channel === ChannelType.STATIC_BILLBOARD
              ? "Upload a billboard image (JPEG, PNG or WebP) to book a static billboard."
              : "Upload an image or video creative to book a digital billboard.",
        };
      }
    }
    for (const field of fileFields) {
      const asset = assetsByField[field.key];
      if (
        asset &&
        !(billboardRule.allowedKinds as string[]).includes(asset.kind)
      ) {
        return {
          ok: false,
          error:
            input.channel === ChannelType.STATIC_BILLBOARD
              ? "Static billboards require an image file (JPEG, PNG or WebP)."
              : "Digital billboards accept an image or video file.",
        };
      }
    }
  }

  const validation = validateChannelSubmission({
    fields: validationFields,
    config,
    assets: assetsByField,
    requireRequired: input.requireRequired,
  });
  if (!validation.valid) {
    return {
      ok: false,
      error:
        Object.values(validation.errors)[0] ??
        "Complete the channel-specific requirements.",
    };
  }

  const links = fields
    .filter((field) => field.inputType === "FILE" && config[field.key])
    .map((field, index) => ({
      assetId: config[field.key],
      fieldKey: field.key,
      sortOrder: index,
    }))
    .filter((link) => assetMap.has(link.assetId));

  const primary = links.length > 0 ? assetMap.get(links[0].assetId) ?? null : null;

  return {
    ok: true,
    config,
    links,
    primary: primary ? { url: primary.url, mime: primary.mime } : null,
  };
}

async function buildCampaignRateSnapshot(
  inventoryId: string | null,
  mediaSlotId: string | null,
  billboardQuote?: BillboardQuote | null
) {
  if (!inventoryId) return null;
  const [inventory, slot] = await Promise.all([
    prisma.mediaInventory.findUnique({
      where: { id: inventoryId },
      select: {
        id: true,
        inventoryCode: true,
        name: true,
        vendorName: true,
        locationDetails: true,
        city: true,
        state: true,
        dimension: true,
        orientation: true,
        ratePerUnit: true,
        unitType: true,
      },
    }),
    mediaSlotId
      ? prisma.mediaSlot.findUnique({
          where: { id: mediaSlotId },
          select: { id: true, label: true, rate: true, unitType: true },
        })
      : Promise.resolve(null),
  ]);
  if (!inventory) return null;
  return {
    inventoryId: inventory.id,
    inventoryCode: inventory.inventoryCode,
    placementName: inventory.name,
    company: inventory.vendorName,
    location: `${inventory.locationDetails}, ${inventory.city}, ${inventory.state}`,
    dimension: inventory.dimension,
    orientation: inventory.orientation,
    baseRate: inventory.ratePerUnit,
    baseUnitType: inventory.unitType,
    slotId: slot?.id ?? null,
    slotLabel: slot?.label ?? null,
    slotRate: slot?.rate ?? null,
    slotUnitType: slot?.unitType ?? null,
    applicableRate: billboardQuote
      ? inventory.ratePerUnit
      : slot?.rate ?? inventory.ratePerUnit,
    applicableUnitType: billboardQuote
      ? billboardQuote.unitType
      : slot?.unitType ?? inventory.unitType,
    billingQuantity: billboardQuote?.quantity ?? null,
    billingTotal: billboardQuote?.total ?? null,
    duration: billboardQuote?.duration ?? null,
    capturedAt: new Date().toISOString(),
  };
}

export type CreateCampaignInput = z.input<typeof CreateCampaignSchema>;

export type CreateCampaignResult =
  | { success: true; data: Campaign }
  | { success: false; error: string };

export async function createCampaignAction(
  input: CreateCampaignInput
): Promise<CreateCampaignResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to create a campaign." };
  }
  if (!session.clientId) {
    return {
      success: false,
      error: "Complete your account setup before creating a campaign.",
    };
  }

  const limited = await enforceRateLimit(
    `campaign-create:${session.id}`,
    20,
    60 * 60_000
  );
  if (!limited.allowed) {
    return {
      success: false,
      error: "Too many campaign submissions. Try again later.",
    };
  }

  const parsed = CreateCampaignSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const channelType = resolveChannel(parsed.data.channel);
  const channelPrep = await prepareChannelSubmission({
    channel: channelType,
    channelConfigJson: parsed.data.channelConfigJson,
    mediaAssetIds: parsed.data.mediaAssetIds,
    ownerId: session.id,
    requireRequired: true,
  });
  if (!channelPrep.ok) {
    return { success: false, error: channelPrep.error };
  }

  let businessProfileId: string | null = null;
  if (parsed.data.businessProfileId) {
    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, clientId: session.clientId },
      select: { id: true },
    });
    if (!profile) {
      return { success: false, error: "That business profile is not available." };
    }
    businessProfileId = profile.id;
  }

  const isBillboard =
    channelType === ChannelType.DIGITAL_BILLBOARD ||
    channelType === ChannelType.STATIC_BILLBOARD;

  let inventoryId: string | null = null;
  let mediaSlotId: string | null = null;
  let billboardQuote: BillboardQuote | null = null;

  if (isBillboard) {
    if (!parsed.data.inventoryId) {
      return {
        success: false,
        error: "Select a billboard placement to book.",
      };
    }
    const inventory = await prisma.mediaInventory.findFirst({
      where: {
        id: parsed.data.inventoryId,
        channel: channelType,
        status: "OPERATIONAL",
      },
      select: { id: true, ratePerUnit: true, unitType: true },
    });
    if (!inventory) {
      return { success: false, error: "That billboard is not available." };
    }
    if (parsed.data.billingQuantity === undefined) {
      return {
        success: false,
        error: "Choose how many days, weeks or months you want to book.",
      };
    }
    const quote = validateBillboardQuote({
      unitType: inventory.unitType,
      ratePerUnit: inventory.ratePerUnit,
      quantity: parsed.data.billingQuantity,
    });
    if (!quote.valid) {
      return { success: false, error: quote.error };
    }
    billboardQuote = quote;
    inventoryId = inventory.id;
  } else {
    if (parsed.data.inventoryId) {
      const inventory = await prisma.mediaInventory.findFirst({
        where: {
          id: parsed.data.inventoryId,
          channel: channelType,
          status: "OPERATIONAL",
        },
        select: { id: true },
      });
      if (!inventory) {
        return {
          success: false,
          error: "That media inventory is not available.",
        };
      }
      inventoryId = inventory.id;
    }

    if (parsed.data.mediaSlotId) {
      const slot = await prisma.mediaSlot.findUnique({
        where: { id: parsed.data.mediaSlotId },
        include: {
          inventory: { select: { id: true, status: true, channel: true } },
        },
      });
      if (
        !slot ||
        slot.inventory.status !== "OPERATIONAL" ||
        slot.inventory.channel !== channelType ||
        !["AVAILABLE", "LIMITED"].includes(slot.status) ||
        slot.booked >= slot.capacity
      ) {
        return {
          success: false,
          error: "That time slot is no longer available. Choose another time.",
        };
      }
      if (inventoryId && slot.inventoryId !== inventoryId) {
        return {
          success: false,
          error: "The selected time slot does not belong to the selected partner.",
        };
      }
      mediaSlotId = slot.id;
      inventoryId = slot.inventoryId;
    }
  }

  const rateSnapshot = await buildCampaignRateSnapshot(
    inventoryId,
    mediaSlotId,
    billboardQuote
  );

  const campaign = await prisma.$transaction(async (tx) => {
    const created = await tx.campaign.create({
      data: {
        campaignNumber: `CAMP-${Date.now().toString().slice(-8)}-${Math.floor(
          Math.random() * 90 + 10
        )}`,
        name: parsed.data.name.trim(),
        channel: channelType,
        status: CampaignStatus.SUBMITTED,
        objective: parsed.data.goal,
        targetLocation: parsed.data.location,
        budget: billboardQuote ? billboardQuote.total : parsed.data.budget,
        duration: billboardQuote ? billboardQuote.duration : parsed.data.duration,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        productService: parsed.data.productService?.trim() || null,
        targetAudience: parsed.data.targetAudience?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        contactEmail: parsed.data.contactEmail?.trim() || null,
        contactPhone: parsed.data.contactPhone?.trim() || null,
        creativeAssetUrl:
          parsed.data.creativeAssetUrl?.trim() || channelPrep.primary?.url || null,
        creativeAssetType:
          parsed.data.creativeAssetType?.trim() || channelPrep.primary?.mime || null,
        channelConfigJson: JSON.stringify({
          ...channelPrep.config,
          ...(rateSnapshot ? { __rateSnapshot: rateSnapshot } : {}),
        }),
        notes: parsed.data.notes?.trim() || null,
        businessProfileId,
        inventoryId,
        mediaSlotId,
        userId: session.id,
        clientId: session.clientId,
      },
    });

    if (channelPrep.links.length > 0) {
      await tx.campaignMediaAsset.createMany({
        data: channelPrep.links.map((link) => ({
          campaignId: created.id,
          assetId: link.assetId,
          fieldKey: link.fieldKey,
          sortOrder: link.sortOrder,
        })),
      });
    }

    await tx.campaignStatusEvent.create({
      data: {
        campaignId: created.id,
        toStatus: CampaignStatus.SUBMITTED,
        actorId: session.id,
        note: "Campaign submitted for review.",
      },
    });

    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: session.clientId,
        action: "CAMPAIGN_SUBMITTED",
        description: `${session.name} submitted campaign "${created.name}" for review.`,
        metadata: JSON.stringify({ campaignId: created.id }),
      },
    });

    return created;
  });

  await notifyAdmins({
    event: "CAMPAIGN_SUBMITTED",
    title: "New campaign submitted",
    body: `${session.name} submitted "${campaign.name}" for review.`,
    link: `/admin/moderation/${campaign.id}`,
  });

  revalidatePath("/portal/dashboard");
  revalidatePath("/portal/campaigns");
  revalidatePath("/admin/moderation");

  return { success: true, data: mapCampaignRecord(campaign) };
}

const SaveDraftSchema = z.object({
  name: z.string().min(1, "Give the draft a name."),
  channel: z.string().optional(),
  location: z.string().optional(),
  budget: z.number().int().min(0).optional(),
  duration: z.string().optional(),
  goal: z.string().optional(),
  businessProfileId: z.string().optional(),
  inventoryId: z.string().optional(),
  mediaSlotId: z.string().optional(),
  billingQuantity: z.number().int().positive().optional(),
  productService: z.string().optional(),
  targetAudience: z.string().optional(),
  startDate: OptionalDate,
  endDate: OptionalDate,
  contactName: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  creativeAssetUrl: z.string().optional(),
  creativeAssetType: z.string().optional(),
  channelConfigJson: z.string().optional(),
  mediaAssetIds: z.array(z.string()).max(20).optional(),
  notes: z.string().optional(),
});

export type SaveCampaignDraftInput = z.input<typeof SaveDraftSchema>;

export async function saveCampaignDraftAction(
  input: SaveCampaignDraftInput
): Promise<CreateCampaignResult> {
  const session = await getSession();
  if (!session) {
    return { success: false, error: "Please sign in to save a draft." };
  }
  if (!session.clientId) {
    return {
      success: false,
      error: "Complete your account setup before saving a draft.",
    };
  }

  const limited = await enforceRateLimit(
    `campaign-draft:${session.id}`,
    40,
    60 * 60_000
  );
  if (!limited.allowed) {
    return { success: false, error: "Too many draft saves. Try again later." };
  }

  const parsed = SaveDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message };
  }

  const channelType = parsed.data.channel
    ? resolveChannel(parsed.data.channel)
    : ChannelType.DIGITAL_BILLBOARD;
  const channelPrep = await prepareChannelSubmission({
    channel: channelType,
    channelConfigJson: parsed.data.channelConfigJson,
    mediaAssetIds: parsed.data.mediaAssetIds,
    ownerId: session.id,
    requireRequired: false,
  });
  if (!channelPrep.ok) {
    return { success: false, error: channelPrep.error };
  }

  let businessProfileId: string | null = null;
  if (parsed.data.businessProfileId) {
    const profile = await prisma.businessProfile.findFirst({
      where: { id: parsed.data.businessProfileId, clientId: session.clientId },
      select: { id: true },
    });
    if (profile) businessProfileId = profile.id;
  }

  const isBillboard =
    channelType === ChannelType.DIGITAL_BILLBOARD ||
    channelType === ChannelType.STATIC_BILLBOARD;

  let inventoryId: string | null = null;
  let mediaSlotId: string | null = null;
  let billboardQuote: BillboardQuote | null = null;

  if (isBillboard) {
    if (parsed.data.inventoryId) {
      const inventory = await prisma.mediaInventory.findFirst({
        where: {
          id: parsed.data.inventoryId,
          channel: channelType,
          status: "OPERATIONAL",
        },
        select: { id: true, ratePerUnit: true, unitType: true },
      });
      if (inventory) {
        inventoryId = inventory.id;
        if (parsed.data.billingQuantity !== undefined) {
          const quote = validateBillboardQuote({
            unitType: inventory.unitType,
            ratePerUnit: inventory.ratePerUnit,
            quantity: parsed.data.billingQuantity,
          });
          if (!quote.valid) {
            return { success: false, error: quote.error };
          }
          billboardQuote = quote;
        }
      }
    }
  } else {
    if (parsed.data.inventoryId) {
      const inventory = await prisma.mediaInventory.findFirst({
        where: { id: parsed.data.inventoryId, status: "OPERATIONAL" },
        select: { id: true },
      });
      if (inventory) inventoryId = inventory.id;
    }

    if (parsed.data.mediaSlotId) {
      const slot = await prisma.mediaSlot.findUnique({
        where: { id: parsed.data.mediaSlotId },
        select: { id: true, inventoryId: true },
      });
      if (slot && (!inventoryId || slot.inventoryId === inventoryId)) {
        mediaSlotId = slot.id;
        inventoryId = slot.inventoryId;
      }
    }
  }

  const rateSnapshot = await buildCampaignRateSnapshot(
    inventoryId,
    mediaSlotId,
    billboardQuote
  );

  const campaign = await prisma.$transaction(async (tx) => {
    const created = await tx.campaign.create({
      data: {
        campaignNumber: `DRAFT-${Date.now().toString().slice(-8)}-${Math.floor(
          Math.random() * 90 + 10
        )}`,
        name: parsed.data.name.trim(),
        channel: channelType,
        status: CampaignStatus.DRAFT,
        objective: parsed.data.goal || "To be defined",
        targetLocation: parsed.data.location || "To be confirmed",
        budget: billboardQuote ? billboardQuote.total : parsed.data.budget || 0,
        duration: billboardQuote
          ? billboardQuote.duration
          : parsed.data.duration || "To be confirmed",
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
        productService: parsed.data.productService?.trim() || null,
        targetAudience: parsed.data.targetAudience?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        contactEmail: parsed.data.contactEmail?.trim() || null,
        contactPhone: parsed.data.contactPhone?.trim() || null,
        creativeAssetUrl:
          parsed.data.creativeAssetUrl?.trim() || channelPrep.primary?.url || null,
        creativeAssetType:
          parsed.data.creativeAssetType?.trim() || channelPrep.primary?.mime || null,
        channelConfigJson: JSON.stringify({
          ...channelPrep.config,
          ...(rateSnapshot ? { __rateSnapshot: rateSnapshot } : {}),
        }),
        notes: parsed.data.notes?.trim() || null,
        businessProfileId,
        inventoryId,
        mediaSlotId,
        userId: session.id,
        clientId: session.clientId,
      },
    });

    if (channelPrep.links.length > 0) {
      await tx.campaignMediaAsset.createMany({
        data: channelPrep.links.map((link) => ({
          campaignId: created.id,
          assetId: link.assetId,
          fieldKey: link.fieldKey,
          sortOrder: link.sortOrder,
        })),
      });
    }

    await tx.campaignStatusEvent.create({
      data: {
        campaignId: created.id,
        toStatus: CampaignStatus.DRAFT,
        actorId: session.id,
        note: "Campaign draft saved.",
      },
    });

    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: session.clientId,
        action: "CAMPAIGN_DRAFT_SAVED",
        description: `${session.name} saved campaign draft "${created.name}".`,
        metadata: JSON.stringify({ campaignId: created.id }),
      },
    });

    return created;
  });

  revalidatePath("/portal/dashboard");
  revalidatePath("/portal/campaigns");
  return { success: true, data: mapCampaignRecord(campaign) };
}

export type SubmitDraftResult =
  | { success: true }
  | { success: false; error: string };

export async function submitCampaignDraftAction(
  campaignId: string
): Promise<SubmitDraftResult> {
  const session = await getSession();
  if (!session) return { success: false, error: "Please sign in." };

  const campaign = await prisma.campaign.findFirst({
    where: session.clientId
      ? {
          id: campaignId,
          OR: [{ userId: session.id }, { clientId: session.clientId }],
        }
      : { id: campaignId, userId: session.id },
  });
  if (!campaign) return { success: false, error: "Campaign draft not found." };
  if (campaign.status !== "DRAFT") {
    return { success: false, error: "Only draft campaigns can be submitted." };
  }
  if (!canTransitionCampaign(campaign.status, "SUBMITTED")) {
    return { success: false, error: "This draft cannot be submitted." };
  }

  const channelFields = await getChannelSpecFields(campaign.channel);
  const channelConfig = parseChannelConfig(campaign.channelConfigJson);
  const mediaLinks = await prisma.campaignMediaAsset.findMany({
    where: { campaignId: campaign.id },
    include: { asset: true },
  });
  const assetsByField: Record<string, ChannelAssetMeta> = {};
  for (const link of mediaLinks) {
    assetsByField[link.fieldKey] = {
      id: link.asset.id,
      kind: link.asset.kind,
      mime: link.asset.mime,
      bytes: link.asset.bytes,
      width: link.asset.width,
      height: link.asset.height,
      durationSec: link.asset.durationSec,
    };
  }
  const billboardRule = billboardCreativeRule(campaign.channel);
  if (billboardRule) {
    const fileFields = channelFields.filter((field) => field.inputType === "FILE");
    const hasAllowedAsset = fileFields.some((field) => {
      const asset = assetsByField[field.key];
      return Boolean(
        asset && (billboardRule.allowedKinds as string[]).includes(asset.kind)
      );
    });
    if (!hasAllowedAsset) {
      return {
        success: false,
        error:
          campaign.channel === ChannelType.STATIC_BILLBOARD
            ? "Upload a billboard image (JPEG, PNG or WebP) before submitting."
            : "Upload an image or video creative before submitting.",
      };
    }
    for (const field of fileFields) {
      const asset = assetsByField[field.key];
      if (
        asset &&
        !(billboardRule.allowedKinds as string[]).includes(asset.kind)
      ) {
        return {
          success: false,
          error:
            campaign.channel === ChannelType.STATIC_BILLBOARD
              ? "Static billboards require an image file (JPEG, PNG or WebP)."
              : "Digital billboards accept an image or video file.",
        };
      }
    }
  }

  const channelValidation = validateChannelSubmission({
    fields: withBillboardCreativeRules(channelFields, campaign.channel),
    config: channelConfig,
    assets: assetsByField,
    requireRequired: true,
  });
  if (!channelValidation.valid) {
    return {
      success: false,
      error:
        Object.values(channelValidation.errors)[0] ??
        "Complete the channel-specific requirements before submitting.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.campaign.update({
      where: { id: campaign.id },
      data: { status: CampaignStatus.SUBMITTED },
    });
    await tx.campaignStatusEvent.create({
      data: {
        campaignId: campaign.id,
        fromStatus: campaign.status,
        toStatus: CampaignStatus.SUBMITTED,
        actorId: session.id,
        note: "Draft submitted for review.",
      },
    });
    await tx.activityLog.create({
      data: {
        userId: session.id,
        clientId: campaign.clientId,
        action: "CAMPAIGN_SUBMITTED",
        description: `${session.name} submitted draft "${campaign.name}" for review.`,
        metadata: JSON.stringify({ campaignId: campaign.id }),
      },
    });
  });

  await notifyAdmins({
    event: "CAMPAIGN_SUBMITTED",
    title: "Campaign submitted for review",
    body: `${session.name} submitted draft "${campaign.name}" for review.`,
    link: `/admin/moderation/${campaign.id}`,
  });

  revalidatePath(`/portal/campaigns/${campaign.id}`);
  revalidatePath("/portal/campaigns");
  revalidatePath("/admin/moderation");
  return { success: true };
}
