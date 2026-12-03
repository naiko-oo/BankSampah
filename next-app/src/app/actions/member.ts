"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getConnection } from "@/lib/db";
import { centsToDecimal, parseStoredCents } from "@/lib/money";
import { MAX_TRANSACTION_CENTS, parseAmountCents } from "@/lib/money";

class PaymentFailure extends Error {}

function withdrawalCode(): string {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()).replaceAll("-", "");
  return `WD-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

function withdrawalError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export async function payMonthlyBill(formData: FormData): Promise<void> {
  const user = await requireRole("nasabah");
  const billId = Number(String(formData.get("bill_id") ?? ""));
  if (!Number.isSafeInteger(billId) || billId < 1) {
    redirect("/nasabah/iuran?paymentError=Tagihan tidak valid.");
  }

  const connection = await getConnection();
  let failure: string | null = null;
  try {
    await connection.query("BEGIN");
    const { rows: bills } = await connection.query<{ nominal: string }>(
      "SELECT nominal FROM monthly_bills WHERE id = $1 FOR SHARE",
      [billId],
    );
    const bill = bills[0];
    if (!bill) throw new PaymentFailure("Tagihan tidak ditemukan.");

    const { rows: existing } = await connection.query(
      "SELECT id FROM bill_payments WHERE bill_id = $1 AND user_id = $2 LIMIT 1",
      [billId, user.id],
    );
    if (existing.length) throw new PaymentFailure("Iuran untuk periode ini sudah dibayar.");

    const { rows: users } = await connection.query<{ saldo: string }>(
      "SELECT saldo FROM users WHERE id = $1 AND role = 'nasabah' FOR UPDATE",
      [user.id],
    );
    const balance = users[0] ? parseStoredCents(users[0].saldo) : null;
    const amount = parseStoredCents(bill.nominal);
    if (balance === null || amount === null) throw new Error("Saldo atau nominal iuran tidak valid.");
    if (balance < amount) throw new PaymentFailure("Saldo hasil penjualan sampah belum mencukupi.");

    await connection.query(
      "INSERT INTO bill_payments (bill_id, user_id, nominal) VALUES ($1, $2, $3)",
      [billId, user.id, centsToDecimal(amount)],
    );
    const update = await connection.query(
      "UPDATE users SET saldo = saldo - $1 WHERE id = $2 AND saldo >= $1",
      [centsToDecimal(amount), user.id],
    );
    if (update.rowCount !== 1) throw new Error("Saldo berubah saat pembayaran diproses.");
    await connection.query("COMMIT");
  } catch (error) {
    try { await connection.query("ROLLBACK"); } catch (rollbackError) { console.error("Gagal membatalkan pembayaran.", rollbackError); }
    failure = error instanceof PaymentFailure ? error.message : "Pembayaran gagal diproses. Coba kembali.";
    if (!(error instanceof PaymentFailure)) console.error("Gagal menyimpan pembayaran iuran.", error);
  } finally {
    connection.release();
  }

  if (failure) redirect(`/nasabah/iuran?paymentError=${encodeURIComponent(failure)}`);
  revalidatePath("/nasabah");
  revalidatePath("/nasabah/iuran");
  revalidatePath("/admin/iuran");
  redirect("/nasabah/iuran?paymentSuccess=1");
}

export async function createWithdrawal(formData: FormData): Promise<void> {
  const user = await requireRole("nasabah");
  const path = "/nasabah/penarikan";
  const method = String(formData.get("metode") ?? "").trim().toLowerCase();
  const accountNumber = String(formData.get("nomor_tujuan") ?? "").trim();
  const ownerName = String(formData.get("nama_pemilik") ?? "").trim();
  const amount = parseAmountCents(String(formData.get("nominal") ?? "").trim(), MAX_TRANSACTION_CENTS);

  if (method !== "gopay" && method !== "dana") withdrawalError(path, "Pilih tujuan GoPay atau DANA.");
  if (!/^\d{8,20}$/.test(accountNumber)) withdrawalError(path, "Nomor GoPay atau DANA harus berisi 8 sampai 20 angka.");
  if (!ownerName || ownerName.length > 100) withdrawalError(path, "Nama pemilik wajib diisi dan maksimal 100 karakter.");
  if (amount === null || amount <= 0n) withdrawalError(path, "Nominal penarikan harus lebih besar dari nol.");

  const connection = await getConnection();
  let withdrawalId = 0;
  let failure: string | null = null;
  try {
    await connection.query("BEGIN");
    const { rows: users } = await connection.query<{ saldo: string }>("SELECT saldo FROM users WHERE id = $1 AND role = 'nasabah' FOR UPDATE", [user.id]);
    const balance = users[0] ? parseStoredCents(users[0].saldo) : null;
    if (balance === null) throw new PaymentFailure("Saldo nasabah tidak valid.");
    if (balance < amount) throw new PaymentFailure("Saldo tidak mencukupi untuk penarikan ini.");

    const result = await connection.query<{ id: number }>(
      "INSERT INTO withdrawals (kode_penarikan, user_id, metode, nomor_tujuan, nama_pemilik, nominal) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [withdrawalCode(), user.id, method, accountNumber, ownerName, centsToDecimal(amount)],
    );
    withdrawalId = result.rows[0].id;
    const update = await connection.query("UPDATE users SET saldo = saldo - $1 WHERE id = $2 AND saldo >= $1", [centsToDecimal(amount), user.id]);
    if (update.rowCount !== 1) throw new Error("Saldo berubah saat penarikan diproses.");
    await connection.query("COMMIT");
  } catch (error) {
    try { await connection.query("ROLLBACK"); } catch (rollbackError) { console.error("Gagal membatalkan penarikan.", rollbackError); }
    failure = error instanceof PaymentFailure ? error.message : "Penarikan gagal diproses. Coba kembali.";
    if (!(error instanceof PaymentFailure)) console.error("Gagal menyimpan penarikan e-wallet.", error);
  } finally {
    connection.release();
  }

  if (failure) withdrawalError(path, failure);
  revalidatePath("/nasabah");
  revalidatePath("/nasabah/riwayat");
  revalidatePath(path);
  redirect(`${path}?success=1&id=${withdrawalId}`);
}
