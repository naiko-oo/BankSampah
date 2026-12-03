import Link from "next/link";
import { createWithdrawal } from "@/app/actions/member";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import type { QueryResultRow } from "pg";

interface Withdrawal extends QueryResultRow {
  id: number;
  kode_penarikan: string;
  metode: "gopay" | "dana";
  nomor_tujuan: string;
  nama_pemilik: string;
  nominal: string;
  tanggal_penarikan: Date;
}

interface WithdrawalPageProps {
  searchParams: Promise<{ error?: string; success?: string; id?: string }>;
}

function maskAccount(value: string): string {
  return value.length > 4 ? `${value.slice(0, 4)}****${value.slice(-3)}` : value;
}

export default async function WithdrawalPage({ searchParams }: WithdrawalPageProps) {
  const user = await requireRole("nasabah");
  const { error, success, id } = await searchParams;
  const [account] = await query<{ saldo: string }>("SELECT saldo FROM users WHERE id = $1 AND role = 'nasabah'", [user.id]);
  const [withdrawal] = success && id ? await query<Withdrawal>("SELECT id, kode_penarikan, metode, nomor_tujuan, nama_pemilik, nominal, tanggal_penarikan FROM withdrawals WHERE id = $1 AND user_id = $2", [Number(id), user.id]) : [];

  return (
    <>
      <header className="page-heading"><div><p className="eyebrow">Saldo tabungan</p><h1>Penarikan saldo</h1><p className="muted">Gunakan saldo hasil penjualan sampah untuk menerima dana ke e-wallet.</p></div><Link className="button button-secondary" href="/nasabah">← Ringkasan</Link></header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {success && withdrawal ? <section className="panel withdrawal-success">
        <div className="success-check" aria-hidden="true">✓</div><p className="eyebrow">Penarikan berhasil</p><h2>Dana berhasil dicatat</h2><p className="muted">Nominal penarikan sudah dikurangi dari saldo tabungan Anda.</p>
        <div className="withdrawal-receipt"><div><span>Penerima</span><strong>{withdrawal.metode === "gopay" ? "GoPay" : "DANA"}</strong><small>{maskAccount(withdrawal.nomor_tujuan)} · {withdrawal.nama_pemilik}</small></div><div><span>Jumlah penarikan</span><strong>{formatRupiah(withdrawal.nominal)}</strong></div><div><span>Waktu</span><strong>{formatTanggal(withdrawal.tanggal_penarikan)}</strong></div></div>
        <div className="form-actions"><Link className="button button-primary" href="/nasabah/penarikan">Tarik lagi</Link><Link className="button button-secondary" href="/nasabah/riwayat">Lihat riwayat</Link></div>
      </section> : <>
        <section className="panel withdrawal-balance"><span>Saldo tersedia</span><strong>{formatRupiah(account?.saldo ?? 0)}</strong></section>
        <section className="panel form-panel withdrawal-form-panel"><div className="panel-heading"><div><h2>Detail penarikan</h2><p className="muted">Isi tujuan e-wallet dan nominal yang ingin ditarik.</p></div></div><form action={createWithdrawal} className="form-stack">
          <label>Tujuan pencairan<select name="metode" required defaultValue=""><option value="" disabled>Pilih e-wallet</option><option value="gopay">GoPay</option><option value="dana">DANA</option></select></label>
          <label>Nomor akun e-wallet<input name="nomor_tujuan" inputMode="numeric" maxLength={20} required placeholder="081234567890" /></label>
          <label>Nama pemilik akun<input name="nama_pemilik" maxLength={100} required placeholder="Nama sesuai akun e-wallet" /></label>
          <label>Nominal penarikan (Rp)<input name="nominal" type="number" min="1" step="1" max="9999999999" required placeholder="200000" /></label>
          <div className="withdrawal-note">Penarikan akan langsung mengurangi saldo tabungan dan tercatat di riwayat transaksi.</div>
          <div className="form-actions"><button className="button button-primary" type="submit">Tarik saldo</button></div>
        </form></section>
      </>}
    </>
  );
}
