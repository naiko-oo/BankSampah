import { describe, expect, it } from "vitest";
import { formatBerat, formatRupiah, formatTanggal } from "./format";

function normalizeSpaces(text: string): string {
  return text.replace(/\u00a0/g, " ");
}

describe("formatter tampilan bank sampah", () => {
  it.each([
    [0, "Rp 0"],
    [1, "Rp 1"],
    [1000, "Rp 1.000"],
    [3500, "Rp 3.500"],
    [72500, "Rp 72.500"],
    [1250000, "Rp 1.250.000"],
    ["0", "Rp 0"],
    ["45000.00", "Rp 45.000"],
    ["17500.49", "Rp 17.500"],
    ["17500.50", "Rp 17.501"],
    [-5000, "-Rp 5.000"],
    ["", "Rp 0"],
    ["   ", "Rp 0"],
    ["bukan-angka", "Rp 0"],
    [Number.NaN, "Rp 0"],
    [Number.POSITIVE_INFINITY, "Rp 0"],
  ])("formatRupiah(%j) menghasilkan %s", (input, expected) => {
    expect(normalizeSpaces(formatRupiah(input))).toBe(expected);
  });

  it.each([
    [0, "0,00 kg"],
    [0.01, "0,01 kg"],
    [0.5, "0,50 kg"],
    [1, "1,00 kg"],
    [1.25, "1,25 kg"],
    [1000, "1.000,00 kg"],
    [1234.56, "1.234,56 kg"],
    ["0", "0,00 kg"],
    ["2.5", "2,50 kg"],
    ["15.755", "15,76 kg"],
    ["", "0,00 kg"],
    ["   ", "0,00 kg"],
    ["abc", "0,00 kg"],
    [Number.NaN, "0,00 kg"],
  ])("formatBerat(%j) menghasilkan %s", (input, expected) => {
    expect(formatBerat(input)).toBe(expected);
  });

  it.each([
    ["2026-11-15T08:53:00Z", "15 November 2026"],
    ["2026-11-15T17:00:00Z", "16 November 2026"],
    ["2026-01-01T00:00:00+07:00", "1 Januari 2026"],
    ["2024-02-29T05:00:00Z", "29 Februari 2024"],
    ["2026-10-30T10:02:00Z", "30 Oktober 2026"],
    [new Date("2026-08-17T03:00:00Z"), "17 Agustus 2026"],
    [new Date("2026-12-31T16:59:59Z"), "31 Desember 2026"],
  ])("formatTanggal(%j) memuat tanggal Jakarta %s", (input, expectedDatePart) => {
    expect(formatTanggal(input)).toContain(expectedDatePart);
  });

  it.each([
    "",
    "bukan-tanggal",
    new Date("invalid"),
  ])("formatTanggal mengembalikan '-' untuk tanggal tidak valid %j", (input) => {
    expect(formatTanggal(input)).toBe("-");
  });
});
