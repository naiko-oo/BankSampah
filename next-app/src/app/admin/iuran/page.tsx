import Link from "next/link";
import { cancelMonthlyBill, saveMonthlyBill } from "@/app/actions/admin";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import type { QueryResultRow } from "pg";

interface Bill extends QueryResultRow {
  id: number;
  periode: string;
  nominal: string;
  jatuh_tempo: string;
  periode_input: string;
  jatuh_tempo_input: string;
  total_nasabah: string;
  sudah_bayar: string;
  belum_bayar: string;
  terlambat: string;
}

interface MemberBillStatus extends QueryResultRow {
  id: number;
  nama_lengkap: string;
  username: string;
  saldo: string;
  paid_at: Date | null;
  status: "Lunas" | "Belum dibayar" | "Terlambat";
}

interface IuranPageProps {
  searchParams: Promise<{ error?: string; saved?: string; selected?: string; edit?: string }>;
}

export default async function MonthlyBillsPage({ searchParams }: IuranPageProps) {
  await requireRole("admin");
  const { error, saved, selected, edit } = await searchParams;
  const bills = await query<Bill>(
    `SELECT b.id, TO_CHAR(b.periode, 'YYYY-MM') AS periode, TO_CHAR(b.periode, 'YYYY-MM') AS periode_input, b.nominal, TO_CHAR(b.jatuh_tempo, 'DD Mon YYYY') AS jatuh_tempo, TO_CHAR(b.jatuh_tempo, 'YYYY-MM-DD') AS jatuh_tempo_input,
      (SELECT COUNT(*) FROM users WHERE role = 'nasabah') AS total_nasabah,
      (SELECT COUNT(*) FROM bill_payments p WHERE p.bill_id = b.id) AS sudah_bayar,
      (SELECT COUNT(*) FROM users WHERE role = 'nasabah' AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = users.id)) AS belum_bayar,
      (SELECT COUNT(*) FROM users WHERE role = 'nasabah' AND b.jatuh_tempo < CURRENT_DATE AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = users.id)) AS terlambat
    FROM monthly_bills b ORDER BY b.periode DESC`,
  );
  const selectedId = Number(selected || bills[0]?.id || 0);
  const selectedBill = bills.find((bill) => bill.id === selectedId) ?? bills[0];
  const editId = Number(edit || 0);
  const editingBill = bills.find((bill) => bill.id === editId);
  const memberStatuses = selectedBill ? await query<MemberBillStatus>(
    `SELECT u.id, u.nama_lengkap, u.username, u.saldo, p.paid_at,
      CASE WHEN p.id IS NOT NULL THEN 'Lunas'
        WHEN b.jatuh_tempo < CURRENT_DATE THEN 'Terlambat'
        ELSE 'Belum dibayar' END AS status
    FROM users u CROSS JOIN monthly_bills b
    LEFT JOIN bill_payments p ON p.bill_id = b.id AND p.user_id = u.id
    WHERE u.role = 'nasabah' AND b.id = $1 ORDER BY u.nama_lengkap`,
    [selectedBill.id],
  ) : [];

  return (
    <>
      <header className="page-heading">
        <div><p className="eyebrow">Keuangan lingkungan</p><h1>Iuran bulanan</h1><p className="muted">Buat tagihan dan pantau pembayaran iuran dari saldo nasabah.</p></div>
      </header>
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {saved && <div className="alert alert-success" role="status">Perubahan tagihan berhasil disimpan.</div>}
      {selectedBill && <section className="stats-grid bill-admin-stats" aria-label="Ringkasan pembayaran">
        <article className="stat-card"><span className="stat-icon">◷</span><span className="stat-label">Total tagihan</span><strong>{selectedBill.total_nasabah}</strong><small>nasabah periode {selectedBill.periode}</small></article>
        <article className="stat-card"><span className="stat-icon">✓</span><span className="stat-label">Sudah bayar</span><strong className="text-green">{selectedBill.sudah_bayar}</strong><small>nasabah lunas</small></article>
        <article className="stat-card"><span className="stat-icon">!</span><span className="stat-label">Belum bayar</span><strong>{selectedBill.belum_bayar}</strong><small>perlu ditindaklanjuti</small></article>
        <article className="stat-card"><span className="stat-icon">⚠</span><span className="stat-label">Terlambat</span><strong className="text-red">{selectedBill.terlambat}</strong><small>melewati jatuh tempo</small></article>
      </section>}
      <div className="content-grid">
        <section className="panel form-panel">
          <div className="panel-heading"><div><h2>{editingBill ? "Edit tagihan" : "Buat tagihan"}</h2><p className="muted">{editingBill ? "Tagihan belum dibayar dapat diubah." : "Satu tagihan untuk setiap periode bulan."}</p></div></div>
          <form action={saveMonthlyBill} className="form-stack">
            <input type="hidden" name="id" value={editingBill?.id ?? ""} />
            <label>Periode bulan<input name="periode" type="month" required defaultValue={editingBill?.periode_input ?? ""} /></label>
            <label>Nominal iuran (Rp)<input name="nominal" type="number" min="1" step="1" required placeholder="10000" defaultValue={editingBill?.nominal ?? ""} /></label>
            <label>Jatuh tempo<input name="jatuh_tempo" type="date" required defaultValue={editingBill?.jatuh_tempo_input ?? ""} /></label>
            <div className="form-actions"><button className="button button-primary" type="submit">{editingBill ? "Simpan perubahan" : "Buat tagihan"}</button>{editingBill && <Link className="button button-secondary" href={`/admin/iuran?selected=${editingBill.id}`}>Batal edit</Link>}</div>
          </form>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h2>Daftar tagihan</h2><p className="muted">Ringkasan pembayaran setiap periode.</p></div></div>
          {bills.length === 0 ? <p className="empty-state">Belum ada tagihan bulanan.</p> : (
            <div className="table-scroll"><table><thead><tr><th>Periode</th><th>Nominal</th><th>Jatuh tempo</th><th>Status pembayaran</th></tr></thead><tbody>
              {bills.map((bill) => <tr key={bill.id} className={selectedBill?.id === bill.id ? "selected-row" : ""}><td><strong>{bill.periode}</strong></td><td className="text-green">{formatRupiah(bill.nominal)}</td><td>{bill.jatuh_tempo}</td><td><Link className="text-link" href={`/admin/iuran?selected=${bill.id}`}>{bill.sudah_bayar}/{bill.total_nasabah} nasabah →</Link><div className="table-actions bill-actions"><Link className="button button-small button-secondary" href={`/admin/iuran?selected=${bill.id}&edit=${bill.id}`}>Edit</Link><form action={cancelMonthlyBill}><input type="hidden" name="id" value={bill.id} /><button className="button button-small button-danger" type="submit">Batalkan</button></form></div></td></tr>)}
            </tbody></table></div>
          )}
        </section>
      </div>
      {selectedBill && <section className="panel admin-member-status">
        <div className="panel-heading"><div><h2>Status nasabah · {selectedBill.periode}</h2><p className="muted">Detail pembayaran untuk tagihan {formatRupiah(selectedBill.nominal)}.</p></div></div>
        <div className="table-scroll"><table><thead><tr><th>Nasabah</th><th>Saldo saat ini</th><th>Status</th><th>Tanggal bayar</th></tr></thead><tbody>{memberStatuses.map((member) => <tr key={member.id}><td><strong>{member.nama_lengkap}</strong><br /><span className="muted">@{member.username}</span></td><td>{formatRupiah(member.saldo)}</td><td><span className={`badge ${member.status === "Lunas" ? "badge-green" : member.status === "Terlambat" ? "badge-red" : "badge-amber"}`}>{member.status}</span></td><td>{member.paid_at ? formatTanggal(member.paid_at) : "—"}</td></tr>)}</tbody></table></div>
      </section>}
    </>
  );
}
