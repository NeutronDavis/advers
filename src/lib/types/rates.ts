export interface ChannelRatePreview {
  scope: "slot" | "inventory" | "channel";
  label: string;
  placementName: string | null;
  company: string | null;
  location: string | null;
  dimension: string | null;
  rate: number;
  maxRate: number | null;
  unitType: string | null;
  slotLabel: string | null;
  count: number;
}
