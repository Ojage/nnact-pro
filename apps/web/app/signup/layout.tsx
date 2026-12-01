import type { Metadata } from "next";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = pageMetadata({
  title: "Create your company",
  description:
    "Create your NNACT Pro account, set up your company and Main Branch, and start running dispatch, field work, estimates, invoices, and customer follow-up in one workspace.",
  path: "/signup",
});

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
