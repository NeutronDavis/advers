import { mockProvider } from "./mock-provider";
import type { PaymentProvider } from "./types";

export type { PaymentProvider } from "./types";

/**
 * Payment gateway not yet decided — using the mock provider.
 * Replace this function when a gateway is selected.
 */
export function getPaymentProvider(): PaymentProvider {
  return mockProvider;
}

export { mockProvider };
export { signMockWebhook } from "./mock-provider";
export type {
  NormalizedProviderEvent,
  OnrampSession,
  OnrampSessionInput,
  PayoutInput,
  PayoutResult,
} from "./types";
