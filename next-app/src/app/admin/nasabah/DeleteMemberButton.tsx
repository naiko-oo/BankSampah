"use client";

import { deleteMember } from "@/app/actions/admin";

export default function DeleteMemberButton({ memberId, memberName }: { memberId: number; memberName: string }) {
  return (
    <form action={deleteMember} onSubmit={(event) => {
      if (!window.confirm(`Hapus akun nasabah ${memberName}? Data akun ini tidak dapat dipulihkan.`)) {
        event.preventDefault();
      }
    }}>
      <input type="hidden" name="id" value={memberId} />
      <button className="button button-small button-danger" type="submit">Hapus</button>
    </form>
  );
}
