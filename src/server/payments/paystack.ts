import { createHmac, timingSafeEqual } from "crypto";

export class PaystackNotConfiguredError extends Error {
  constructor() {
    super(
      "Paystack payment is not configured yet. Add PAYSTACK_SECRET_KEY to enable campaign payments."
    );
    this.name = "PaystackNotConfiguredError";
  }
}

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
}

function getSecretKey(): string {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!secret) throw new PaystackNotConfiguredError();
  return secret;
}

export function paystackCallbackUrl(): string {
  if (process.env.PAYSTACK_CALLBACK_URL?.trim()) {
    return process.env.PAYSTACK_CALLBACK_URL.trim();
  }
  const base = (process.env.NEXTAUTH_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
  return `${base}/api/payments/paystack/callback`;
}

export interface InitializePaystackInput {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface InitializedPaystackTransaction {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export async function initializePaystackTransaction(
  input: InitializePaystackInput
): Promise<InitializedPaystackTransaction> {
  const secret = getSecretKey();
  const response = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      reference: input.reference,
      callback_url: input.callbackUrl || paystackCallbackUrl(),
      metadata: input.metadata ?? {},
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | {
        status?: boolean;
        message?: string;
        data?: {
          authorization_url?: string;
          access_code?: string;
          reference?: string;
        };
      }
    | null;
  if (
    !response.ok ||
    !payload?.status ||
    !payload.data?.authorization_url ||
    !payload.data.reference
  ) {
    throw new Error(
      payload?.message || "Could not initialize Paystack transaction."
    );
  }
  return {
    authorizationUrl: payload.data.authorization_url,
    accessCode: payload.data.access_code || "",
    reference: payload.data.reference,
  };
}

export interface VerifiedPaystackTransaction {
  status: string;
  reference: string;
  amount: number;
  currency: string;
}

export async function verifyPaystackTransaction(
  reference: string
): Promise<VerifiedPaystackTransaction> {
  const secret = getSecretKey();
  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secret}` },
      cache: "no-store",
    }
  );
  const payload = (await response.json().catch(() => null)) as
    | {
        status?: boolean;
        message?: string;
        data?: {
          status?: string;
          reference?: string;
          amount?: number;
          currency?: string;
        };
      }
    | null;
  if (!response.ok || !payload?.status || !payload.data?.reference) {
    throw new Error(
      payload?.message || "Could not verify Paystack transaction."
    );
  }
  return {
    status: payload.data.status || "failed",
    reference: payload.data.reference,
    amount: payload.data.amount ?? 0,
    currency: payload.data.currency || "NGN",
  };
}

export function verifyPaystackWebhookSignature(
  rawBody: string,
  signature: string | null
): boolean {
  if (!signature) return false;
  try {
    const secret = getSecretKey();
    const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
    const a = Buffer.from(signature.trim().toLowerCase());
    const b = Buffer.from(expected.toLowerCase());
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
