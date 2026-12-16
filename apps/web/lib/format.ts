export type CorridorCode = "PH" | "VN" | "TH" | "BR";

export type FiatCurrency = "PHP" | "VND" | "THB" | "BRL";

export type CorridorStatus = "LIVE" | "READY";

export type CorridorConfig = {
  code: CorridorCode;
  country: CorridorCode;
  rail: string;
  currency: FiatCurrency;
  locale: string;
  timeZone: string;
  flag: string;
  status: CorridorStatus;
  /** Indicative local currency per USDC for clearly labelled sandbox fallbacks. */
  indicativeRate: number;
  /** Default amount shown in the demo flow. */
  demoAmount: number;
  /** Conservative default amount for a funded live sandbox payer. */
  liveAmount: number;
  provider: string;
  beneficiary: string;
  qrHint: string;
  payoutRail: string;
  /** Sample payload for the clearly labelled sandbox flow. PH is a real QR-shaped sample; READY corridors are sandbox placeholders. */
  demoQr: string;
};

export const CORRIDOR_CODES = ["PH", "VN", "TH", "BR"] as const;

export const FIAT_CURRENCIES = ["PHP", "VND", "THB", "BRL"] as const;

export const DEFAULT_CORRIDOR: CorridorCode = "PH";

export const CORRIDORS: Record<CorridorCode, CorridorConfig> = {
  PH: {
    code: "PH",
    country: "PH",
    rail: "QR Ph",
    currency: "PHP",
    locale: "en-PH",
    timeZone: "Asia/Manila",
    flag: "\u{1F1F5}\u{1F1ED}",
    status: "LIVE",
    indicativeRate: 63.584,
    demoAmount: 17_250,
    liveAmount: 1_000,
    provider: "Maya",
    beneficiary: "Maria Santos",
    qrHint: "Maya / GCash / QR Ph string",
    payoutRail: "QRPH",
    demoQr:
      "351CENTURY6006MAKATI62560014com.paymaya.qr0522WDCgPhz9nBDmiwXCC47XLe0708222859336304E411",
  },
  VN: {
    code: "VN",
    country: "VN",
    rail: "VietQR",
    currency: "VND",
    locale: "vi-VN",
    timeZone: "Asia/Ho_Chi_Minh",
    flag: "\u{1F1FB}\u{1F1F3}",
    status: "READY",
    indicativeRate: 26_150,
    demoAmount: 500_000,
    liveAmount: 250_000,
    provider: "VietQR",
    beneficiary: "Nguyen Minh Anh",
    qrHint: "VietQR / napas 247 payload",
    payoutRail: "VIETQR",
    demoQr: "TULAY-SANDBOX-VN-VIETQR-DEMO-PAYLOAD-000000",
  },
  TH: {
    code: "TH",
    country: "TH",
    rail: "PromptPay",
    currency: "THB",
    locale: "th-TH",
    timeZone: "Asia/Bangkok",
    flag: "\u{1F1F9}\u{1F1ED}",
    status: "READY",
    indicativeRate: 32.4,
    demoAmount: 10_000,
    liveAmount: 500,
    provider: "PromptPay",
    beneficiary: "Siriporn Chai",
    qrHint: "PromptPay / Thai QR payload",
    payoutRail: "PROMPTPAY",
    demoQr: "TULAY-SANDBOX-TH-PROMPTPAY-DEMO-PAYLOAD-000000",
  },
  BR: {
    code: "BR",
    country: "BR",
    rail: "Pix",
    currency: "BRL",
    locale: "pt-BR",
    timeZone: "America/Sao_Paulo",
    flag: "\u{1F1E7}\u{1F1F7}",
    status: "READY",
    indicativeRate: 5.42,
    demoAmount: 500,
    liveAmount: 50,
    provider: "Pix",
    beneficiary: "Ana Souza",
    qrHint: "Pix copia e cola / BR Code payload",
    payoutRail: "PIX",
    demoQr: "TULAY-SANDBOX-BR-PIX-DEMO-PAYLOAD-000000",
  },
};

export function isCorridorCode(value: unknown): value is CorridorCode {
  return (
    typeof value === "string" &&
    (CORRIDOR_CODES as readonly string[]).includes(value)
  );
}

export function isFiatCurrency(value: unknown): value is FiatCurrency {
  return (
    typeof value === "string" &&
    (FIAT_CURRENCIES as readonly string[]).includes(value)
  );
}

export function corridorConfig(code: CorridorCode): CorridorConfig {
  return CORRIDORS[code] ?? CORRIDORS[DEFAULT_CORRIDOR];
}

export function corridorFromCountry(value: unknown): CorridorCode {
  return isCorridorCode(value) ? value : DEFAULT_CORRIDOR;
}

export function formatUsdc(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatFiat(
  value: number,
  currency: FiatCurrency,
  locale = "en-US",
): string {
  const fractionDigits = currency === "VND" ? 0 : 2;

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatLocalCurrency(
  value: number,
  corridor: CorridorCode | FiatCurrency = DEFAULT_CORRIDOR,
): string {
  if (isCorridorCode(corridor)) {
    const config = corridorConfig(corridor);
    return formatFiat(value, config.currency, config.locale);
  }

  return formatFiat(value, corridor);
}

/** Backwards-compatible helper for the flagship peso corridor. */
export function formatPhp(value: number): string {
  return formatLocalCurrency(value, "PH");
}

export function formatRate(value: string | number): string {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n.toFixed(4) : "—";
}

export function shortAddress(address: string, visible = 5): string {
  if (!address) return "—";
  if (address.length <= visible * 2 + 1) return address;
  return `${address.slice(0, visible)}…${address.slice(-visible)}`;
}

export function formatDate(
  value: string | number,
  timeZone = CORRIDORS[DEFAULT_CORRIDOR].timeZone,
): string {
  const date =
    typeof value === "number" ? new Date(value * 1000) : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

export function stroopsToUsdc(stroops: string | number | bigint): number {
  const n =
    typeof stroops === "bigint"
      ? Number(stroops)
      : typeof stroops === "string"
        ? Number(stroops)
        : stroops;
  return n / 10_000_000;
}

export function usdcToStroops(amount: number): bigint {
  return BigInt(Math.round(amount * 10_000_000));
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function statusTone(
  status: string,
): "neutral" | "info" | "success" | "warning" | "danger" {
  const normalized = status.toUpperCase();
  if (normalized.includes("COMPLETE") || normalized.includes("SETTLED"))
    return "success";
  if (normalized.includes("PROCESS") || normalized.includes("PENDING"))
    return "warning";
  if (normalized.includes("FAIL") || normalized.includes("ERROR"))
    return "danger";
  if (normalized.includes("QUEUE") || normalized.includes("AWAIT"))
    return "info";
  return "neutral";
}

export function corridorStatusTone(status: CorridorStatus) {
  return status === "LIVE" ? ("success" as const) : ("info" as const);
}
