const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const beratFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const tanggalFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

function toFiniteNumber(value: string | number): number {
  if (typeof value === "string" && value.trim() === "") {
    return 0;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function formatRupiah(value: string | number): string {
  return rupiahFormatter.format(toFiniteNumber(value));
}

export function formatBerat(value: string | number): string {
  return `${beratFormatter.format(toFiniteNumber(value))} kg`;
}

export function formatTanggal(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return tanggalFormatter.format(date);
}
