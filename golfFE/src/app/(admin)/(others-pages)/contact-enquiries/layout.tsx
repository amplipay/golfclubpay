import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Enquiries | eData Financial Group Golf Club CRM",
  description: "View demo and contact enquiries submitted from the Golf ERP landing page.",
};

export default function ContactEnquiriesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
