"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronLeft,
  Compass,
  Ellipsis,
  Home,
  Map,
  Menu,
  Search,
  Tag,
  Ticket,
  User,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import LanguageMenu from "@/components/i18n/LanguageMenu";
import GeneLogo from "@/components/brand/GeneLogo";
import GlobalSearch from "@/components/search/GlobalSearch";
import { trackLead } from "@/lib/analytics";
import ui from "./Navbar.module.css";

const links = [
  ["/", "home", "Home", Home],
  ["/ready-plans", "readyPlans", "Ready Plans", Map],
  ["/offers", "offers", "Offers", Tag],
  ["/destinations", "destinations", "Destinations", Compass],
  ["/events", "events", "Events", CalendarDays],
  ["/pricing", "pricing", "Pricing", Ticket],
] as const;

export function SiteNavigation() {
  const path = usePathname();
  // Home supplies local search. The itinerary supplies its own back and save actions.
  if (path === "/" || /^\/(admin|auth|api)(\/|$)/.test(path) || path.startsWith("/ready-plans/")) return null;
  return (
    <Navbar
      key={path}
      topMenu={/^\/(profile|ai|ai-planner|planner|editor|plan-summary|signin|signup|payment|activate|firebase-account)(\/|$)/.test(
        path,
      )}
    />
  );
}

type Panel = "search" | "account" | "menu";
export default function Navbar({
  search,
  favorite,
  topMenu = false,
}: {
  search?: ReactNode;
  favorite?: ReactNode;
  topMenu?: boolean;
}) {
  const path = usePathname();
  const { t } = useLanguage();
  const [panel, setPanel] = useState<Panel | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const current = (href: string) => path === href || path.startsWith(href + "/");
  const extraActive = links.slice(4).some(([href]) => current(href));
  useEffect(() => {
    if (!panel) return;
    const dismiss = (e: Event) => {
      const node = e.target as Node;
      if (!popup.current?.contains(node) && !trigger.current?.contains(node)) setPanel(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel(null);
        trigger.current?.focus();
      }
    };
    popup.current
      ?.querySelector<HTMLElement>(panel === "search" ? "input" : "a")
      ?.focus({ preventScroll: true });
    document.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [panel]);
  const toggle = (name: Panel) => ({
    type: "button" as const,
    "aria-expanded": panel === name,
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      trigger.current = e.currentTarget;
      setPanel(panel === name ? null : name);
    },
  });
  const items = links.map(([href, key, title, Icon]) => (
    <Link
      key={href}
      href={href}
      prefetch={false}
      aria-current={current(href) ? "page" : undefined}
      onClick={() => {
        setPanel(null);
        if (path === "/" && href === "/pricing")
          trackLead("ai_planner_started", {
            source: "home_hero_top_cta",
            contentName: "Plan Smarter With AI",
          });
      }}
    >
      <Icon size={19} aria-hidden />
      <span>{t("nav." + key, title)}</span>
    </Link>
  ));
  return (
    <header className={ui.header} data-top={topMenu} data-plan={!!favorite}>
      <div className={ui.bar}>
        <div className={ui.brand}>
          <Link
            href={favorite ? "/ready-plans" : "/"}
            aria-label={favorite ? t("nav.readyPlans", "Ready Plans") : t("nav.home", "Home")}
          >
            {favorite && <ChevronLeft className="shrink-0" size={18} />}
            <GeneLogo imageClassName="h-auto w-[154px]" priority />
          </Link>
        </div>
        <nav className={ui.links} aria-label={t("nav.menu", "Menu")}>
          {items}
          {!topMenu && (
            <button {...toggle("menu")} className={ui.more} data-active={extraActive}>
              {panel === "menu" ? <X size={19} /> : <Ellipsis size={19} />}
              <span>{t("nav.more", "More")}</span>
            </button>
          )}
        </nav>
        <div className={ui.tools}>
          {favorite}
          <button {...toggle("search")} aria-label={t("nav.search", "Search")}>
            <Search size={19} />
          </button>
          <button
            {...toggle("account")}
            aria-label={t("nav.profile", "Profile")}
            data-active={current("/profile")}
          >
            <User size={19} />
          </button>
          <LanguageMenu embedded />
          {topMenu && (
            <button {...toggle("menu")} className={ui.menu} aria-label={t("nav.menu", "Menu")}>
              {panel === "menu" ? <X /> : <Menu />}
            </button>
          )}
        </div>
        {panel && (
          <div
            ref={popup}
            className={ui.popup}
            data-panel={panel}
            onClick={(e) => {
              if ((e.target as Element).closest("a")) setPanel(null);
            }}
          >
            {panel === "menu" && (topMenu ? items : items.slice(4))}
            {panel === "account" && (
              <>
                <Link href="/profile">{t("nav.profile", "Profile")}</Link>
                <Link href={path === "/" ? "/signin?entry=home" : "/signin"}>{t("nav.login", "Login")}</Link>
              </>
            )}
            {panel === "search" && (search ?? <GlobalSearch compact />)}
          </div>
        )}
      </div>
    </header>
  );
}
