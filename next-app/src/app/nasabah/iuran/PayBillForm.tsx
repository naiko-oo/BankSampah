"use client";

import type { FormEvent } from "react";

interface PayBillFormProps {
  billId: number;
  action: (formData: FormData) => void;
}

export default function PayBillForm({ billId, action }: PayBillFormProps) {
  function confirmPayment(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm("Bayar iuran ini menggunakan saldo tabungan Anda?")) {
      event.preventDefault();
    }
  }

  return <form action={action} onSubmit={confirmPayment}><input type="hidden" name="bill_id" value={billId} /><button className="button button-primary" type="submit">Bayar dengan saldo</button></form>;
}
