"use client";

import { removeDemoDataAction } from "@/app/actions";

export function RemoveDemoForm() {
  return <form action={removeDemoDataAction} onSubmit={event => {
    if (!window.confirm("Remove all demo costs, payments, suppliers, and progress history from this project? This cannot be undone.")) event.preventDefault();
  }} className="mt-4">
    <input type="hidden" name="confirmed" value="yes" />
    <button className="btn-secondary border-red-300 text-red-800">Remove demo data</button>
    <p className="mt-2 text-xs text-gray-500">This permanently removes the demo transactions and cannot be undone. Download a backup first if you need to keep them.</p>
  </form>;
}
