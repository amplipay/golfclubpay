import { redirect } from "next/navigation";

/** CRM subdomain has no public landing — golfLP serves golfclubpay.com */
export default function RootPage() {
  redirect("/signin");
}
