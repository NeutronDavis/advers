"use client";

import React from "react";
import { Printer } from "lucide-react";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn btn-outline btn-sm rounded-xl gap-2 text-xs font-bold print:hidden"
    >
      <Printer className="h-3.5 w-3.5" aria-hidden />
      Print or save as PDF
    </button>
  );
}
