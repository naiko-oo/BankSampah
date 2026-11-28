import { describe, expect, it } from "vitest";
import {
  centsToDecimal,
  depositSubtotalCents,
  MAX_CATEGORY_PRICE_CENTS,
  MAX_TRANSACTION_CENTS,
  parseAmountCents,
  parseStoredCents,
  parseWeightCents,
} from "./money";

describe("aturan nominal bank sampah", () => {
  it.each([
    ["1", 100n],
    ["0.01", 1n],
    ["0.1", 10n],
    ["0.10", 10n],
    ["125.4", 12_540n],
    ["125.40", 12_540n],
    ["3500", 350_000n],
    [" 3500 ", 350_000n],
    ["\t4250.75\n", 425_075n],
    ["00050", 5_000n],
    ["1000000", 100_000_000n],
    ["99999999.99", MAX_CATEGORY_PRICE_CENTS],
    ["9999999999.99", MAX_TRANSACTION_CENTS],
    ["500000.05", 50_000_005n],
    ["75.99", 7_599n],
  ])("parseAmountCents menerima nominal valid %j -> %s", (input, expected) => {
    expect(parseAmountCents(input)).toBe(expected);
  });

  it.each([
    "",
    "   ",
    "0",
    "0.0",
    "0.00",
    "-1",
    "-0.01",
    "1.234",
    "1,25",
    "abc",
    "10000000000",
    ".50",
    "10.",
    "+10",
    "1e3",
  ])("parseAmountCents menolak nominal tidak valid %j", (input) => {
    expect(parseAmountCents(input)).toBeNull();
  });

  it.each([
    ["0", 0n],
    ["0.00", 0n],
    ["125.5", 12_550n],
    ["9999999999.99", MAX_TRANSACTION_CENTS],
  ])("parseStoredCents membaca saldo tersimpan %j -> %s", (input, expected) => {
    expect(parseStoredCents(input)).toBe(expected);
  });

  it.each(["-5.00", "invalid"])("parseStoredCents menolak nilai rusak %j", (input) => {
    expect(parseStoredCents(input)).toBeNull();
  });

  it.each([
    ["0.01", 1n],
    ["0.1", 10n],
    ["1", 100n],
    ["12.34", 1_234n],
    [" 2.5 ", 250n],
    ["999999.99", 99_999_999n],
  ])("parseWeightCents menerima berat valid %j -> %s", (input, expected) => {
    expect(parseWeightCents(input)).toBe(expected);
  });

  it.each([
    "0",
    "0.00",
    "-1",
    "1.234",
    "1000000",
    "abc",
  ])("parseWeightCents menolak berat tidak valid %j", (input) => {
    expect(parseWeightCents(input)).toBeNull();
  });

  it.each([
    ["0.01", "0.49", "0.00"],
    ["0.01", "0.50", "0.01"],
    ["0.01", "1.49", "0.01"],
    ["0.01", "1.50", "0.02"],
    ["1.25", "3500", "4375.00"],
    ["2.50", "4200", "10500.00"],
    ["0.33", "100", "33.00"],
    ["3.33", "3333.33", "11099.99"],
  ])("depositSubtotalCents(%s kg, Rp %s) = %s", (w, p, expected) => {
    const weight = parseWeightCents(w)!;
    const price = parseAmountCents(p, MAX_CATEGORY_PRICE_CENTS)!;
    expect(centsToDecimal(depositSubtotalCents(weight, price))).toBe(expected);
  });

  it.each([
    [0n, "0.00"],
    [5n, "0.05"],
    [105n, "1.05"],
    [MAX_TRANSACTION_CENTS, "9999999999.99"],
  ])("centsToDecimal(%s) -> %s", (cents, expected) => {
    expect(centsToDecimal(cents)).toBe(expected);
  });
});
