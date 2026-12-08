export function formatUsdc(value: number, digits = 2): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatPhp(value: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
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

export function formatDate(value: string | number): string {
  const date =
    typeof value === "number"
      ? new Date(value * 1000)
      : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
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
