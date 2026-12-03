import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { requireRole } from "@/lib/auth";
import { query } from "@/lib/db";
import type { QueryResultRow } from "pg";

interface UnpaidBill extends QueryResultRow {
  id: number;
  sudah_bayar: boolean;
}

export default async function MemberLayout({ children }: LayoutProps<"/nasabah">) {
  const user = await requireRole("nasabah");
  const [unpaidBill] = await query<UnpaidBill>(
    `SELECT b.id, EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1) AS sudah_bayar
    FROM monthly_bills b
    WHERE NOT EXISTS (SELECT 1 FROM bill_payments p WHERE p.bill_id = b.id AND p.user_id = $1)
    ORDER BY b.periode DESC LIMIT 1`,
    [user.id],
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/nasabah"><span className="brand-icon">♻</span><span>Bank Sampah<small>Portal nasabah</small></span></Link>
        <nav className="side-nav" aria-label="Navigasi nasabah">
          <Link href="/nasabah">Ringkasan</Link>
          <Link href="/nasabah/riwayat">Riwayat transaksi</Link>
          <Link href="/nasabah/penarikan">Penarikan saldo</Link>
          <Link className="nav-bill-link" href="/nasabah/iuran">Iuran Bulanan{unpaidBill && <span className="nav-alert-dot" aria-label="Ada iuran yang belum dibayar">Belum bayar</span>}</Link>
        </nav>
        <div className="sidebar-user">
          <span className="avatar">{user.namaLengkap.slice(0, 1).toUpperCase()}</span>
          <span className="user-copy"><strong>{user.namaLengkap}</strong><small>Nasabah</small></span>
          <form action={logout}><button className="icon-button" aria-label="Keluar" title="Keluar">↗</button></form>
        </div>
      </aside>
      <main className="main-content">{children}</main>
    </div>
  );
}
