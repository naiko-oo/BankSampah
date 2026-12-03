import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import { formatRupiah } from "@/lib/format";
import { addAdminOperationalBalance } from "@/app/actions/admin";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireRole("admin");
  const [account] = await query<{ saldo: string }>("SELECT saldo FROM users WHERE id = $1 AND role = 'admin'", [user.id]);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/admin"><span className="brand-icon">♻</span><span>Bank Sampah<small>Panel pengurus</small></span></Link>
        <nav className="side-nav" aria-label="Navigasi pengurus">
          <Link href="/admin">Ringkasan</Link>
          <Link href="/admin/kategori">Kategori sampah</Link>
          <Link href="/admin/iuran">Iuran bulanan</Link>
          <Link href="/admin/nasabah">Data nasabah</Link>
          <Link href="/admin/transaksi">Transaksi</Link>
          <Link href="/admin/laporan">Laporan</Link>
        </nav>
        <section className="sidebar-funds" aria-label="Dana pengurus">
          <p className="eyebrow">Dana pengurus</p>
          <strong>{formatRupiah(account?.saldo ?? 0)}</strong>
          <small>Saldo untuk membayar setoran nasabah.</small>
          <form action={addAdminOperationalBalance}>
            <input name="nominal" type="number" min="1" step="1" placeholder="Nominal tambah saldo" aria-label="Nominal tambah saldo" required />
            <button className="button button-secondary" type="submit">Tambah</button>
          </form>
        </section>
        <div className="sidebar-user">
          <span className="avatar">{user.namaLengkap.slice(0, 1).toUpperCase()}</span>
          <span className="user-copy"><strong>{user.namaLengkap}</strong><small>Administrator</small></span>
          <form action={logout}><button className="icon-button" aria-label="Keluar" title="Keluar">↗</button></form>
        </div>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
