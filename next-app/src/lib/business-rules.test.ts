import { describe, expect, it } from "vitest";
import {
  categoryValidationError,
  depositFormValidationError,
  memberValidationError,
  withdrawalBalanceError,
  withdrawalFormValidationError,
} from "./business-rules";
import { MAX_CATEGORY_PRICE_CENTS, MAX_TRANSACTION_CENTS } from "./money";

describe("validasi kategori (25 test)", () => {
  it.each([
    ["Botol plastik", 350_000n, ""],
    ["Kardus", 1n, "Kardus kering"],
    ["A", 100n, ""],
    ["K".repeat(100), MAX_CATEGORY_PRICE_CENTS, "x".repeat(2000)],
    ["  Botol PET  ", 50_000n, "Bersih tanpa label"],
    ["Logam Aluminium", 1_500_000n, "Kaleng minuman"],
    ["Kertas HVS", 250_000n, ""],
    ["Besi Tua", 450_000n, "Semua jenis besi"],
    ["Kaca Bening", 80_000n, ""],
    ["♻️".repeat(50), 10_000n, "Emoji unicode"],
  ])("menerima kategori valid %j", (name, price, desc) => {
    expect(categoryValidationError(name, price, desc)).toBeNull();
  });

  it.each([
    ["", 100n, "", /Nama kategori/],
    ["   ", 100n, "", /Nama kategori/],
    ["\t\n ", 100n, "", /Nama kategori/],
    ["a".repeat(101), 100n, "", /Nama kategori/],
    ["♻️".repeat(101), 100n, "", /Nama kategori/],
    ["Kertas", null, "", /Tarif/],
    ["Kertas", MAX_CATEGORY_PRICE_CENTS + 1n, "", /Tarif/],
    ["Kertas", MAX_CATEGORY_PRICE_CENTS + 100n, "", /Tarif/],
    ["Kertas", 100n, "x".repeat(2001), /Deskripsi/],
    ["Kertas", 100n, "y".repeat(2500), /Deskripsi/],
    ["", null, "", /Nama kategori/],
    ["   ", null, "desc", /Nama kategori/],
    ["Plastik", null, "x".repeat(2001), /Tarif/],
    ["a".repeat(150), 500n, "ok", /Nama kategori/],
    ["Kaca", 99_999_999_999n, "", /Tarif/],
  ])("menolak kategori tidak valid (%j)", (name, price, desc, pattern) => {
    expect(categoryValidationError(name, price, desc)).toMatch(pattern);
  });
});

describe("validasi nasabah (35 test)", () => {
  const baseMember = {
    id: 0,
    name: "Budi Santoso",
    username: "budi",
    password: "password123",
    phone: "",
    address: "",
  };

  it.each([
    { ...baseMember },
    { ...baseMember, id: 1, password: "" },
    { ...baseMember, id: 5, password: "newpassword" },
    { ...baseMember, password: "p".repeat(8) },
    { ...baseMember, password: "p".repeat(72) },
    { ...baseMember, name: "N".repeat(100) },
    { ...baseMember, username: "u".repeat(50) },
    { ...baseMember, username: "budi.santoso_01-rt" },
    { ...baseMember, phone: "08123456789012345678" },
    { ...baseMember, address: "Jl. Mawar ".repeat(200) },
  ])("menerima data nasabah valid %#", (input) => {
    expect(memberValidationError(input)).toBeNull();
  });

  it.each([
    [{ ...baseMember, name: "" }, /Nama dan username/],
    [{ ...baseMember, name: "n".repeat(101) }, /Nama dan username/],
    [{ ...baseMember, name: "n".repeat(150) }, /Nama dan username/],
    [{ ...baseMember, username: "" }, /Nama dan username/],
    [{ ...baseMember, username: "u".repeat(51) }, /Nama dan username/],
    [{ ...baseMember, username: "u".repeat(80) }, /Nama dan username/],
    [{ ...baseMember, password: "" }, /minimal 8/],
    [{ ...baseMember, password: "1" }, /minimal 8/],
    [{ ...baseMember, password: "1234567" }, /minimal 8/],
    [{ ...baseMember, id: 2, password: "short" }, /minimal 8/],
    [{ ...baseMember, id: 2, password: "1234567" }, /minimal 8/],
    [{ ...baseMember, password: "p".repeat(73) }, /72 karakter/],
    [{ ...baseMember, password: "p".repeat(100) }, /72 karakter/],
    [{ ...baseMember, phone: "0".repeat(21) }, /Nomor telepon/],
    [{ ...baseMember, phone: "0".repeat(30) }, /Nomor telepon/],
    [{ ...baseMember, address: "a".repeat(2001) }, /Nomor telepon/],
    [{ ...baseMember, address: "a".repeat(3000) }, /Nomor telepon/],
    [{ ...baseMember, name: "", username: "" }, /Nama dan username/],
    [{ ...baseMember, id: 0, password: "abc" }, /akun baru minimal 8/],
    [{ ...baseMember, id: 9, password: "abc" }, /Kata sandi baru minimal 8/],
    [{ ...baseMember, id: 3, password: "x".repeat(73) }, /72 karakter/],
    [{ ...baseMember, phone: "1".repeat(21), address: "ok" }, /Nomor telepon/],
    [{ ...baseMember, phone: "0812", address: "z".repeat(2001) }, /Nomor telepon/],
    [{ ...baseMember, name: "😀".repeat(101) }, /Nama dan username/],
  ])("menolak data nasabah tidak valid %#", (input, pattern) => {
    expect(memberValidationError(input)).toMatch(pattern);
  });

  it("menolak username yang mengandung spasi atau karakter terlarang", () => {
    expect(memberValidationError({ ...baseMember, username: "budi santoso" })).toMatch(/username/i);
  });
});

describe("validasi setoran (16 test)", () => {
  it.each([
    [1, 1, 1, ""],
    [2, 3, 3, "Setoran rutin"],
    [99, 50, 50, "x".repeat(2000)],
    [10, 10, 10, "Plastik & kertas"],
    [5, 25, 25, ""],
    [1000, 1, 1, "OK"],
  ])("menerima setoran valid userId=%i rows=%i", (userId, catCount, weightCount, note) => {
    expect(depositFormValidationError(userId, catCount, weightCount, note)).toBeNull();
  });

  it.each([
    [0, 1, 1, "", /Pilih nasabah/],
    [-1, 1, 1, "", /Pilih nasabah/],
    [Number.NaN, 1, 1, "", /Pilih nasabah/],
    [1.5, 1, 1, "", /Pilih nasabah/],
    [2, 0, 0, "", /Tambahkan/],
    [2, -1, -1, "", /Tambahkan/],
    [2, 2, 1, "", /Tambahkan/],
    [2, 1, 2, "", /Tambahkan/],
    [2, 51, 51, "", /Tambahkan/],
    [2, 1, 1, "x".repeat(2001), /Catatan/],
  ])("menolak setoran tidak valid (%i, %i, %i)", (userId, catCount, weightCount, note, pattern) => {
    expect(depositFormValidationError(userId, catCount, weightCount, note)).toMatch(pattern);
  });
});

describe("validasi penarikan dan saldo (24 test)", () => {
  it.each([
    [1, 1n, ""],
    [2, 100n, "Tarik tunai"],
    [5, 50_000n, ""],
    [10, MAX_TRANSACTION_CENTS, ""],
    [99, 1_000_000n, "x".repeat(2000)],
  ])("menerima form penarikan valid userId=%i", (userId, amount, note) => {
    expect(withdrawalFormValidationError(userId, amount, note)).toBeNull();
  });

  it.each([
    [0, 100n, "", /Pilih nasabah/],
    [-3, 100n, "", /Pilih nasabah/],
    [Number.NaN, 100n, "", /Pilih nasabah/],
    [2.5, 100n, "", /Pilih nasabah/],
    [2, null, "", /Nominal/],
    [2, MAX_TRANSACTION_CENTS + 1n, "", /Nominal/],
    [2, MAX_TRANSACTION_CENTS + 999n, "", /Nominal/],
    [2, 100n, "x".repeat(2001), /Catatan/],
    [2, 500n, "y".repeat(2500), /Catatan/],
  ])("menolak form penarikan tidak valid %#", (userId, amount, note, pattern) => {
    expect(withdrawalFormValidationError(userId, amount, note)).toMatch(pattern);
  });

  it.each([
    [1n, 1n],
    [100n, 100n],
    [50n, 100n],
    [MAX_TRANSACTION_CENTS, MAX_TRANSACTION_CENTS],
  ])("menerima penarikan %s dengan saldo %s", (amount, balance) => {
    expect(withdrawalBalanceError(amount, balance)).toBeNull();
  });

  it.each([
    [1n, 0n, /tidak mencukupi/],
    [101n, 100n, /tidak mencukupi/],
    [MAX_TRANSACTION_CENTS, MAX_TRANSACTION_CENTS - 1n, /tidak mencukupi/],
    [1n, -1n, /tidak valid/],
    [0n, -100n, /tidak valid/],
    [500n, -500n, /tidak valid/],
  ])("menolak penarikan %s dengan saldo %s", (amount, balance, pattern) => {
    expect(withdrawalBalanceError(amount, balance)).toMatch(pattern);
  });
});
