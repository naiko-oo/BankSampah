import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import type { QueryResultRow } from "pg";

interface StatsRow extends QueryResultRow {
  nasabah: string; kategori: string; setoran: string; saldo_operasional: string;
  iuran_periode: string | null; iuran_nominal: string; iuran_lunas: string;
  iuran_belum: string; iuran_terlambat: string;
}
interface RecentTransaction extends QueryResultRow {
  id: number; kode_transaksi: string; jenis_transaksi: "setor" | "tarik";
  total_nominal: string; tanggal_transaksi: Date; nama_nasabah: string;
}

function PersonIcon() {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.7-3.4 3-5.2 7-5.2s6.3 1.8 7 5.2" /></svg>;
}

export default async function AdminDashboard() {
  const admin = await requireRole("admin");
  const [stats] = await query<StatsRow>(
    `WITH latest_bill AS (SELECT * FROM monthly_bills ORDER BY periode DESC LIMIT 1)
    SELECT (SELECT COUNT(*) FROM users WHERE role = 'nasabah') AS nasabah,
      (SELECT COUNT(*) FROM categories) AS kategori,
      COALESCE((SELECT SUM(total_nominal) FROM transactions WHERE jenis_transaksi = 'setor'), 0) AS setoran,
      (SELECT saldo FROM users WHERE id = $1 AND role = 'admin') AS saldo_operasional,
      (SELECT TO_CHAR(periode, 'YYYY-MM') FROM latest_bill) AS iuran_periode,
      COALESCE((SELECT nominal FROM latest_bill), 0) AS iuran_nominal,
      COALESCE((SELECT COUNT(*) FROM users u CROSS JOIN latest_bill b WHERE u.role = 'nasabah' AND EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = u.id)), 0) AS iuran_lunas,
      COALESCE((SELECT COUNT(*) FROM users u CROSS JOIN latest_bill b WHERE u.role = 'nasabah' AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = u.id)), 0) AS iuran_belum,
      COALESCE((SELECT COUNT(*) FROM users u CROSS JOIN latest_bill b WHERE u.role = 'nasabah' AND b.jatuh_tempo < CURRENT_DATE AND NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = u.id)), 0) AS iuran_terlambat`,
    [admin.id],
  );
  const transactions = await query<RecentTransaction>(
    `SELECT t.id, t.kode_transaksi, t.jenis_transaksi, t.total_nominal, t.tanggal_transaksi, u.nama_lengkap AS nama_nasabah
     FROM transactions t JOIN users u ON u.id = t.user_id ORDER BY t.tanggal_transaksi DESC, t.id DESC LIMIT 8`,
  );
  return <>
    <header className="page-heading"><div><p className="eyebrow">Ringkasan pengurus</p><h1>Dashboard</h1><p className="muted">Pantau aktivitas bank sampah dari satu tempat.</p></div><Link className="button button-primary" href="/admin/transaksi/setor">+ Catat setoran</Link></header>
    <section className="stats-grid" aria-label="Statistik">
      <article className="stat-card"><span className="stat-icon"><PersonIcon /></span><span className="stat-label">Total nasabah</span><strong>{stats?.nasabah ?? 0}</strong><small>akun terdaftar</small></article>
      <article className="stat-card"><span className="stat-icon">♻</span><span className="stat-label">Kategori sampah</span><strong>{stats?.kategori ?? 0}</strong><small>jenis aktif</small></article>
      <article className="stat-card"><span className="stat-icon">Rp</span><span className="stat-label">Total setoran</span><strong className="text-green">{formatRupiah(stats?.setoran ?? 0)}</strong><small>akumulasi seluruh waktu</small></article>
      <article className="stat-card"><span className="stat-icon">Rp</span><span className="stat-label">Saldo operasional</span><strong className="text-green">{formatRupiah(stats?.saldo_operasional ?? 0)}</strong><small>dana untuk membayar setoran</small></article>
    </section>
    <section className="iuran-dashboard-section"><div className="section-heading"><div><p className="eyebrow">Keuangan lingkungan</p><h2>Ringkasan iuran {stats?.iuran_periode ? `· ${stats.iuran_periode}` : "terbaru"}</h2><p className="muted">Pantau pembayaran iuran dari dashboard utama.</p></div><Link className="text-link" href="/admin/iuran">Kelola iuran →</Link></div>
      <div className="stats-grid iuran-dashboard-grid"><article className="stat-card"><span className="stat-icon">Rp</span><span className="stat-label">Nominal iuran</span><strong className="text-green">{stats?.iuran_periode ? formatRupiah(stats.iuran_nominal) : "—"}</strong><small>{stats?.iuran_periode ? `periode ${stats.iuran_periode}` : "belum ada tagihan"}</small></article><article className="stat-card"><span className="stat-icon">✓</span><span className="stat-label">Sudah bayar</span><strong className="text-green">{stats?.iuran_lunas ?? 0}</strong><small>nasabah lunas</small></article><article className="stat-card"><span className="stat-icon">!</span><span className="stat-label">Belum bayar</span><strong>{stats?.iuran_belum ?? 0}</strong><small>perlu ditindaklanjuti</small></article><article className="stat-card"><span className="stat-icon">!</span><span className="stat-label">Terlambat</span><strong className="text-red">{stats?.iuran_terlambat ?? 0}</strong><small>melewati jatuh tempo</small></article></div>
    </section>
    <section className="panel"><div className="panel-heading"><div><h2>Transaksi terbaru</h2><p className="muted">Aktivitas setoran dan transaksi admin terakhir.</p></div><Link className="text-link" href="/admin/transaksi">Lihat semua →</Link></div>{transactions.length === 0 ? <p className="empty-state">Belum ada transaksi yang tercatat.</p> : <div className="table-scroll"><table><thead><tr><th>Kode transaksi</th><th>Nasabah</th><th>Jenis</th><th>Tanggal</th><th className="align-right">Nominal</th></tr></thead><tbody>{transactions.map((transaction) => <tr key={transaction.id}><td className="mono">{transaction.kode_transaksi}</td><td>{transaction.nama_nasabah}</td><td><span className={`badge ${transaction.jenis_transaksi === "setor" ? "badge-green" : "badge-amber"}`}>{transaction.jenis_transaksi === "setor" ? "Setoran" : "Penarikan admin"}</span></td><td>{formatTanggal(transaction.tanggal_transaksi)}</td><td className="align-right">{formatRupiah(transaction.total_nominal)}</td></tr>)}</tbody></table></div>}</section>
  </>;
}
