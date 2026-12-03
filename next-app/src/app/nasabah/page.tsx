import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import type { QueryResultRow } from "pg";

interface MemberBalance extends QueryResultRow {
  saldo: string;
}

interface RecentTransaction extends QueryResultRow {
  id: number;
  kode_transaksi: string;
  jenis_transaksi: "setor" | "tarik" | "ewallet";
  total_nominal: string;
  tanggal_transaksi: Date;
  sumber: "transaksi" | "ewallet";
}

interface WasteCategory extends QueryResultRow {
  id: number;
  nama_kategori: string;
  harga_per_kg: string;
  deskripsi: string | null;
}

export default async function MemberDashboard() {
  const user = await requireRole("nasabah");
  const [account] = await query<MemberBalance>("SELECT saldo FROM users WHERE id = $1 AND role = 'nasabah'", [user.id]);
  const transactions = await query<RecentTransaction>(
    `SELECT id, kode_transaksi, jenis_transaksi, total_nominal, tanggal_transaksi, sumber
     FROM (
       SELECT id, kode_transaksi, jenis_transaksi, total_nominal, tanggal_transaksi, 'transaksi' AS sumber FROM transactions WHERE user_id = $1
       UNION ALL
       SELECT id, kode_penarikan AS kode_transaksi, 'ewallet' AS jenis_transaksi, nominal AS total_nominal, tanggal_penarikan AS tanggal_transaksi, 'ewallet' AS sumber FROM withdrawals WHERE user_id = $1
     ) history ORDER BY tanggal_transaksi DESC, id DESC LIMIT 5`,
    [user.id],
  );
  const categories = await query<WasteCategory>(
    "SELECT id, nama_kategori, harga_per_kg, deskripsi FROM categories ORDER BY nama_kategori",
  );

  return (
    <>
      <header className="page-heading">
        <div><p className="eyebrow">Portal nasabah</p><h1>Halo, {user.namaLengkap.split(" ")[0]}</h1><p className="muted">Berikut ringkasan tabungan dan aktivitas Anda.</p></div>
        <Link className="button button-secondary" href="/nasabah/riwayat">Riwayat transaksi</Link>
      </header>
      <section className="balance-card">
        <div><span className="balance-label">Saldo tabungan saat ini</span><strong>{formatRupiah(account?.saldo ?? 0)}</strong><span className="balance-note">Saldo diperbarui setiap transaksi setoran atau penarikan dicatat.</span></div>
        <span className="balance-art" aria-hidden="true">♻</span>
      </section>
      <section className="panel category-panel">
        <div className="panel-heading"><div><h2>Kategori sampah</h2><p className="muted">Jenis sampah dan tarif yang berlaku saat ini.</p></div><span className="category-count">{categories.length} jenis</span></div>
        {categories.length === 0 ? <p className="empty-state">Belum ada kategori sampah yang tersedia.</p> : (
          <div className="category-grid">
            {categories.map((category) => <article className="category-card" key={category.id}>
              <div className="category-icon" aria-hidden="true">♻</div>
              <div className="category-copy"><h3>{category.nama_kategori}</h3><p>{category.deskripsi || "Kategori sampah yang dapat disetorkan."}</p></div>
              <strong className="category-price">{formatRupiah(category.harga_per_kg)}<small>/ kg</small></strong>
            </article>)}
          </div>
        )}
      </section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Aktivitas terbaru</h2><p className="muted">Riwayat transaksi tabungan Anda.</p></div><Link className="text-link" href="/nasabah/riwayat">Lihat riwayat →</Link></div>
        {transactions.length === 0 ? <p className="empty-state">Belum ada transaksi pada akun Anda.</p> : (
          <div className="table-scroll"><table><thead><tr><th>Kode transaksi</th><th>Jenis</th><th>Tanggal</th><th className="align-right">Nominal</th></tr></thead>
            <tbody>{transactions.map((transaction) => <tr key={`${transaction.sumber}-${transaction.id}`}>
              <td className="mono">{transaction.kode_transaksi}</td>
              <td><span className={`badge ${transaction.jenis_transaksi === "setor" ? "badge-green" : transaction.jenis_transaksi === "ewallet" ? "badge-blue" : "badge-amber"}`}>{transaction.jenis_transaksi === "setor" ? "Setoran" : transaction.jenis_transaksi === "ewallet" ? "Penarikan e-wallet" : "Penarikan"}</span></td>
              <td>{formatTanggal(transaction.tanggal_transaksi)}</td><td className="align-right">{formatRupiah(transaction.total_nominal)}</td>
            </tr>)}</tbody></table></div>
        )}
      </section>
    </>
  );
}
