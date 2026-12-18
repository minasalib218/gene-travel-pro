"use client";

import GeneLogo from "@/components/brand/GeneLogo";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/payments", label: "Payments & Passes" },
  { href: "/admin/passes", label: "Pass Controls" },
  { href: "/admin/ready-plans", label: "Ready Plans" },
  { href: "/admin/destinations", label: "Destinations" },
  { href: "/admin/offers", label: "Offers" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/ai-monitoring", label: "AI Monitoring" },
  { href: "/admin/api-health", label: "API Health" },
  { href: "/admin/affiliate-links", label: "Affiliate Links" },
  { href: "/admin/traffic", label: "Traffic Analytics" },
  { href: "/admin/errors", label: "Errors & Logs" },
  { href: "/admin/support", label: "Support" },
  { href: "/admin/settings", label: "Settings" },
];

function isReadyPlanStudioPath(pathname: string) {
  return pathname === "/admin/ready-plans" || pathname.startsWith("/admin/ready-plans/");
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isReadyPlanStudio = isReadyPlanStudioPath(pathname);

  return (
    <main className="min-h-screen bg-[#060606] text-white">
      <div className="fixed inset-0 -z-10 bg-[radial-gradient(circle_at_top,rgba(255,122,0,0.14),transparent_18%),linear-gradient(180deg,#0b0b0b,#050505)]" />
      <div className="fixed inset-0 -z-10 bg-[linear-gradient(115deg,rgba(255,122,0,0.06),transparent_30%,transparent_72%,rgba(255,255,255,0.03))]" />

      <header className="relative z-40 bg-[#102220]">
        <div className="mx-auto flex min-h-16 max-w-[1760px] items-center justify-between gap-2 px-3 md:px-6">
          <Link href="/" aria-label="Gene Travel home" className="flex min-h-11 items-center">
            <GeneLogo imageClassName="h-auto w-[144px]" priority />
          </Link>
          <details key={pathname} className={isReadyPlanStudio ? "relative" : "relative lg:hidden"}>
            <summary className="flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm hover:bg-white/10">
              Admin menu{" "}
              <span aria-hidden className="text-[#ff7846]">
                ▾
              </span>
            </summary>
            <div className="absolute end-0 top-full mt-1 max-h-[75dvh] w-[min(90vw,320px)] overflow-y-auto rounded-2xl bg-[#102220] p-3 shadow-xl">
              <div className="grid text-sm md:hidden">
                <a href="/admin/open-ai" className="px-4 py-3">
                  Open AI Planner
                </a>
                <Link href="/profile" className="px-4 py-3">
                  Admin Profile
                </Link>
              </div>
              <nav aria-label="Admin tools" className={isReadyPlanStudio ? "" : "lg:hidden"}>
                {NAV_ITEMS.map((item) => (
                  <AdminLink key={item.href} {...item} />
                ))}
              </nav>
              <Link className="block px-4 py-3 text-sm" href="/">
                View website
              </Link>
            </div>
          </details>
          <div className="hidden items-center gap-6 text-sm md:flex">
            <a href="/admin/open-ai" className="py-3 hover:text-orange-300">
              Open AI Planner
            </a>
            <Link href="/profile" className="py-3 hover:text-orange-300">
              Admin Profile
            </Link>
          </div>
          <form action="/api/admin/logout" method="post">
            <button className="min-h-11 rounded-xl px-3 text-sm hover:bg-white/10">Logout</button>
          </form>
        </div>
      </header>
      <div
        className={`mx-auto py-4 ${isReadyPlanStudio ? "max-w-[1760px] px-2 md:px-4" : "max-w-[1600px] px-3 md:px-6"}`}
      >
        <div className="overflow-hidden rounded-2xl bg-black/35">
          <div className={isReadyPlanStudio ? "block" : "grid gap-0 lg:grid-cols-[280px_1fr]"}>
            {!isReadyPlanStudio ? (
              <aside className="hidden border-b border-white/10 bg-white/[0.03] p-4 lg:block lg:border-b-0 lg:border-r lg:border-white/10 lg:p-5">
                <div className="rounded-[26px] border border-white/10 bg-black/25 p-4">
                  <div className="text-[11px] uppercase tracking-[0.24em] text-[#ffbf82]">Navigation</div>
                  <nav className="mt-4 space-y-2">
                    {NAV_ITEMS.map((item) => (
                      <AdminLink key={item.href} href={item.href} label={item.label} />
                    ))}
                  </nav>
                </div>

                <div className="mt-4 rounded-[26px] border border-white/10 bg-black/25 p-4 text-sm text-white/60">
                  Admin bypass is enabled here, so the team can inspect AI pages and summary flows without the
                  traveler payment gate.
                </div>
              </aside>
            ) : null}

            <section className={isReadyPlanStudio ? "p-2 md:p-4 xl:p-5" : "p-5 md:p-6"}>{children}</section>
          </div>
        </div>
      </div>
    </main>
  );
}

function AdminLink({ href, label }: { href: string; label: string }) {
  const path = usePathname();
  const active = path === href || (href !== "/admin" && path.startsWith(href + "/"));
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
      className={`block rounded-xl px-4 py-3 text-sm hover:bg-white/10 ${active ? "bg-[#ff4f0f]/10 text-[#ff986d]" : "text-white/85"}`}
    >
      {label}
    </Link>
  );
}
