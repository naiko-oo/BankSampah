import Link from "next/link";
import { payMonthlyBill } from "@/app/actions/member";
import PayBillForm from "@/app/nasabah/iuran/PayBillForm";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah } from "@/lib/format";
import type { QueryResultRow } from "pg";

interface MonthlyBill extends QueryResultRow {
  id: number;
  periode: string;
  nominal: string;
  jatuh_tempo: string;
  sudah_bayar: boolean;
  terlambat: boolean;
}

interface PaymentHistory extends QueryResultRow {
  id: number;
  periode: string;
  nominal: string;
  paid_at: Date;
}

interface MonthlyBillPageProps {
  searchParams: Promise<{ paymentError?: string; paymentSuccess?: string; status?: string }>;
}

export default async function MonthlyBillPage({ searchParams }: MonthlyBillPageProps) {
  const user = await requireRole("nasabah");
  const { paymentError, paymentSuccess, status = "semua" } = await searchParams;
  const [account] = await query<{ saldo: string }>(
    "SELECT saldo FROM users WHERE id = $1 AND role = 'nasabah'",
    [user.id],
  );
  const bills = await query<MonthlyBill>(
    `SELECT b.id, TO_CHAR(b.periode, 'YYYY-MM') AS periode, b.nominal, TO_CHAR(b.jatuh_tempo, 'DD Mon YYYY') AS jatuh_tempo,
      EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1) AS sudah_bayar,
      (b.jatuh_tempo < CURRENT_DATE AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1)) AS terlambat
    FROM monthly_bills b
    WHERE ($2 = 'semua' OR ($2 = 'lunas' AND EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1))
      OR ($2 = 'belum' AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1))
      OR ($2 = 'terlambat' AND b.jatuh_tempo < CURRENT_DATE AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1)))
    ORDER BY b.periode DESC`,
    [user.id, ["semua", "lunas", "belum", "terlambat"].includes(status) ? status : "semua"],
  );
  const payments = await query<PaymentHistory>(
    `SELECT p.id, TO_CHAR(b.periode, 'YYYY-MM') AS periode, p.nominal, p.paid_at
    FROM bill_payments p JOIN monthly_bills b ON b.id = p.bill_id
    WHERE p.user_id = $1 ORDER BY p.paid_at DESC LIMIT 5`,
    [user.id],
  );

  return (
    <>
      <header className="page-heading">
        <div><p className="eyebrow">Keuangan lingkungan</p><h1>Iuran Bulanan</h1><p className="muted">Bayar iuran sampah menggunakan saldo hasil penjualan sampah Anda.</p></div>
        <Link className="button button-secondary" href="/nasabah">← Ringkasan</Link>
      </header>
      {paymentError && <div className="alert alert-error payment-alert" role="alert">{paymentError}</div>}
      {paymentSuccess && <div className="alert alert-success" role="status">Iuran bulanan berhasil dibayar dari saldo tabungan Anda.</div>}
      <section className="bill-balance panel"><div><span className="stat-label">Saldo tersedia</span><strong>{formatRupiah(account?.saldo ?? 0)}</strong></div><span className="bill-balance-note">Saldo berasal dari penjualan sampah yang tercatat.</span></section>
      <section className="panel bill-list-panel">
        <div className="panel-heading"><div><h2>Daftar tagihan</h2><p className="muted">Semua iuran yang dibuat oleh pengurus.</p></div><span className="category-count">{bills.length} periode</span></div>
        <nav className="bill-filters" aria-label="Filter tagihan">
          {[["semua", "Semua"], ["belum", "Belum dibayar"], ["terlambat", "Terlambat"], ["lunas", "Lunas"]].map(([value, label]) => <Link className={status === value ? "filter-active" : ""} href={`/nasabah/iuran?status=${value}`} key={value}>{label}</Link>)}
        </nav>
        {bills.length === 0 ? <p className="empty-state">Belum ada tagihan iuran untuk saat ini.</p> : <div className="bill-list">
          {bills.map((bill) => <article className="bill-row" key={bill.id}>
            <div><p className="eyebrow">Periode {bill.periode}</p><h2>Iuran sampah</h2><p className="muted">Jatuh tempo {bill.jatuh_tempo}</p></div>
            <div className="bill-row-amount"><span className="stat-label">Nominal iuran</span><strong>{formatRupiah(bill.nominal)}</strong></div>
            <span className={`badge ${bill.sudah_bayar ? "badge-green" : bill.terlambat ? "badge-red" : "badge-amber"}`}>{bill.sudah_bayar ? "Lunas" : bill.terlambat ? "Terlambat" : "Belum dibayar"}</span>
            {!bill.sudah_bayar && <PayBillForm billId={bill.id} action={payMonthlyBill} />}
          </article>)}
        </div>}
      </section>
      <section className="panel payment-history-panel">
        <div className="panel-heading"><div><h2>Riwayat pembayaran</h2><p className="muted">Lima pembayaran iuran terakhir.</p></div></div>
        {payments.length === 0 ? <p className="empty-state">Belum ada pembayaran iuran.</p> : <div className="table-scroll"><table><thead><tr><th>Periode</th><th>Tanggal bayar</th><th className="align-right">Nominal</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment.id}><td><strong>Iuran {payment.periode}</strong></td><td>{new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date(payment.paid_at))}</td><td className="align-right text-green">{formatRupiah(payment.nominal)}</td></tr>)}</tbody></table></div>}
      </section>
    </>
  );
}
