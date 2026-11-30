import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = { title: "Admin – MIPS TP2", robots: { index: false } };

export default function AdminPage() {
  return <AdminApp />;
}
