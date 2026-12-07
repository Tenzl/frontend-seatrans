import type { Metadata } from "next";
import { AccountShell } from "@/features/account/AccountShell";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "My Account",
};
export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AccountShell>{children}</AccountShell>;
}
