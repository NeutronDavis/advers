"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import {
  createCampaignAction,
  saveCampaignDraftAction,
} from "@/server/actions/campaigns";
import type { Campaign } from "@/lib/types/campaign";
import type { ChannelSpecField } from "@/lib/channel-specs";
import type { MediaAssetDTO } from "@/lib/media";

export type { Campaign } from "@/lib/types/campaign";

export interface BusinessProfileOption {
  id: string;
  name: string;
  isPrimary: boolean;
}

export interface BillboardBookingDraft {
  billingQuantity: number;
  unitType: string;
  ratePerUnit: number;
  totalBill: number;
  duration: string;
  asset: MediaAssetDTO;
  dimension?: string | null;
  locationDetails?: string | null;
}

export interface CampaignCreateInput {
  name: string;
  channel: string;
  location: string;
  budget: number;
  duration: string;
  goal: string;
  businessProfileId?: string;
  inventoryId?: string;
  mediaSlotId?: string;
  billingQuantity?: number;
  productService?: string;
  targetAudience?: string;
  startDate?: string;
  endDate?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  creativeAssetUrl?: string;
  creativeAssetType?: string;
  channelConfigJson?: string;
  mediaAssetIds?: string[];
  notes?: string;
}

interface CampaignContextType {
  campaigns: Campaign[];
  businessProfiles: BusinessProfileOption[];
  channelSpecs: Record<string, ChannelSpecField[]>;
  addCampaign: (campaign: CampaignCreateInput) => Promise<Campaign | null>;
  saveDraft: (campaign: CampaignCreateInput) => Promise<Campaign | null>;
  isModalOpen: boolean;
  selectedChannel: string;
  selectedInventoryId: string | null;
  selectedMediaSlotId: string | null;
  selectedBillboardBooking: BillboardBookingDraft | null;
  openCreateModal: (
    channel?: string,
    inventoryId?: string,
    mediaSlotId?: string,
    billboardBooking?: BillboardBookingDraft
  ) => void;
  closeCreateModal: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CampaignContext = createContext<CampaignContextType | undefined>(undefined);

export function CampaignProvider({
  children,
  initialCampaigns = [],
  businessProfiles = [],
  channelSpecs = {},
}: {
  children: React.ReactNode;
  initialCampaigns?: Campaign[];
  businessProfiles?: BusinessProfileOption[];
  channelSpecs?: Record<string, ChannelSpecField[]>;
}) {
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState("");
  const [selectedInventoryId, setSelectedInventoryId] = useState<string | null>(null);
  const [selectedMediaSlotId, setSelectedMediaSlotId] = useState<string | null>(null);
  const [selectedBillboardBooking, setSelectedBillboardBooking] =
    useState<BillboardBookingDraft | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setCampaigns(initialCampaigns);
  }, [initialCampaigns]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const openCreateModal = useCallback(
    (
      channel?: string,
      inventoryId?: string,
      mediaSlotId?: string,
      billboardBooking?: BillboardBookingDraft
    ) => {
      setSelectedChannel(channel || "");
      setSelectedInventoryId(inventoryId || null);
      setSelectedMediaSlotId(mediaSlotId || null);
      setSelectedBillboardBooking(billboardBooking || null);
      setIsModalOpen(true);
    },
    []
  );

  const closeCreateModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedChannel("");
    setSelectedInventoryId(null);
    setSelectedMediaSlotId(null);
    setSelectedBillboardBooking(null);
  }, []);

  const addCampaign = useCallback(
    async (data: CampaignCreateInput): Promise<Campaign | null> => {
      const result = await createCampaignAction(data);

      if (!result.success) {
        showToast(result.error);
        return null;
      }

      setCampaigns((prev) => [result.data, ...prev]);
      closeCreateModal();
      showToast(`Campaign "${result.data.name}" submitted for media review!`);
      return result.data;
    },
    [closeCreateModal, showToast]
  );

  const saveDraft = useCallback(
    async (data: CampaignCreateInput): Promise<Campaign | null> => {
      const result = await saveCampaignDraftAction(data);

      if (!result.success) {
        showToast(result.error);
        return null;
      }

      setCampaigns((prev) => [result.data, ...prev]);
      closeCreateModal();
      showToast(`Draft "${result.data.name}" saved. Submit it when you're ready.`);
      return result.data;
    },
    [closeCreateModal, showToast]
  );

  return (
    <CampaignContext.Provider
      value={{
        campaigns,
        businessProfiles,
        channelSpecs,
        addCampaign,
        saveDraft,
        isModalOpen,
        selectedChannel,
        selectedInventoryId,
        selectedMediaSlotId,
        selectedBillboardBooking,
        openCreateModal,
        closeCreateModal,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CampaignContext.Provider>
  );
}

export function useCampaign() {
  const context = useContext(CampaignContext);
  if (!context) {
    throw new Error("useCampaign must be used within a CampaignProvider");
  }
  return context;
}
