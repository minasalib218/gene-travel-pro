import { buildSeoMetadata } from "@/lib/seo";

export const metadata = buildSeoMetadata({
  title: "Your Gene Travel Account",
  description: "Sign in to Gene Travel, create an account or reset your password.",
  path: "/firebase-account",
  noIndex: true,
});

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
