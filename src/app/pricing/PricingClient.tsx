"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import LemonCheckoutButton from "@/components/payments/LemonCheckoutButton";
import { getPlanRules, type GenePlanType } from "@/lib/credits/planRules";
import { trackAnalyticsEvent, trackCheckoutStart, trackPurchaseSuccess } from "@/lib/analytics";

type CurrencyCode = "USD" | "EUR" | "GBP" | "SAR" | "AED" | "EGP";

type CurrencyState = {
  rates: Record<CurrencyCode, number>;
  source: "live" | "fallback";
  updatedAt: string | null;
};

type TierCard = {
  key: GenePlanType;
  title: string;
  tagline: string;
  basePriceUSD: number;
  highlight?: boolean;
};

const BRAND_ORANGE = "#ff7a00";
const currencySymbols: Record<CurrencyCode, string> = {
  USD: "$",
  EUR: "EUR ",
  GBP: "GBP ",
  SAR: "SAR ",
  AED: "AED ",
  EGP: "EGP ",
};

function formatMoney(amount: number, currency: CurrencyCode) {
  return `${currencySymbols[currency]}${Math.round(amount).toLocaleString()}`;
}

function statLabel(value: number | null, label: string) {
  if (value === null) return `Unlimited ${label}`;
  return `${value} ${label}`;
}

export default function PricingPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const bgUrl = "/bg/pricing-airplane.jpg";
  const [currency, setCurrency] = useState<CurrencyCode>("USD");
  const [currencyState, setCurrencyState] = useState<CurrencyState>({
    rates: {
      USD: 1,
      EUR: 0.92,
      GBP: 0.79,
      SAR: 3.75,
      AED: 3.67,
      EGP: 50,
    },
    source: "fallback",
    updatedAt: null,
  });
  const [paymentFlowState, setPaymentFlowState] = useState<"idle" | "checking" | "active" | "failed" | "unknown">("idle");
  const [paymentFlowMessage, setPaymentFlowMessage] = useState<string | null>(null);

  useEffect(() => {
    trackAnalyticsEvent("pricing_view", {
      contentName: "Pricing",
      category: "commerce",
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadRates() {
      try {
        const res = await fetch("/api/pricing/currencies", { cache: "no-store" });
        const json = (await res.json().catch(() => null)) as
          | { ok?: boolean; rates?: Record<CurrencyCode, number>; source?: "live" | "fallback"; updatedAt?: string | null }
          | null;
        if (!cancelled && res.ok && json?.ok && json.rates) {
          setCurrencyState({
            rates: json.rates,
            source: json.source || "fallback",
            updatedAt: json.updatedAt || null,
          });
        }
      } catch {
        // keep fallback rates
      }
    }
    loadRates();
    return () => {
      cancelled = true;
    };
  }, []);

  const tiers: TierCard[] = useMemo(
    () => [
      {
        key: "starter",
        title: t("pricing.starter.name", "Starter"),
        tagline: t("pricing.starter.tagline", "Focused planning for one strong trip"),
        basePriceUSD: 25,
      },
      {
        key: "pro",
        title: t("pricing.pro.name", "Pro"),
        tagline: t("pricing.pro.tagline", "Balanced power for deeper trip design"),
        basePriceUSD: 40,
        highlight: true,
      },
      {
        key: "agency",
        title: t("pricing.agency.name", "Agency"),
        tagline: t("pricing.agency.tagline", "Full planning power with premium controls"),
        basePriceUSD: 50,
      },
    ],
    [t],
  );
  const pendingCheckout = useMemo(() => {
    const requested = searchParams.get("checkout");
    return requested === "starter" || requested === "pro" || requested === "agency"
      ? requested
      : null;
  }, [searchParams]);
  const completedPaymentId = useMemo(() => {
    const paymentState = searchParams.get("payment");
    const paymentId = searchParams.get("paymentId");
    return paymentState === "success" && paymentId ? paymentId : null;
  }, [searchParams]);

  useEffect(() => {
    if (!completedPaymentId) {
      setPaymentFlowState("idle");
      setPaymentFlowMessage(null);
      return;
    }

    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let purchaseTracked = false;
    const startedAt = Date.now();

    async function pollStatus() {
      setPaymentFlowState("checking");
      setPaymentFlowMessage("Payment received. We’re activating your Gene pass now.");

      try {
        const res = await fetch(`/api/payment/status?paymentId=${encodeURIComponent(completedPaymentId)}`, {
          cache: "no-store",
        });
        const json = (await res.json().catch(() => null)) as
          | {
              status?: "PENDING" | "PAID" | "FAILED" | "REFUNDED" | "UNKNOWN";
              passStatus?: "ACTIVE" | "EXPIRED" | "REFUNDED" | "NONE";
              planType?: string | null;
              amount?: number | null;
              currency?: string | null;
              providerOrderId?: string | null;
            }
          | null;

        if (cancelled) return;

        if (json?.passStatus === "ACTIVE") {
          setPaymentFlowState("active");
          setPaymentFlowMessage("Your pass is live. Sending you to the AI Planner now.");

          if (!purchaseTracked) {
            purchaseTracked = true;
            trackPurchaseSuccess(json.planType || "Gene Travel", json.amount ?? 0, json.currency || "USD", {
              paymentId: completedPaymentId,
              orderId: json.providerOrderId || undefined,
              transactionId: completedPaymentId,
              provider: "lemonSqueezy",
              planType: json.planType || undefined,
              source: "pricing_popup_checkout",
            });
          }

          timeout = setTimeout(() => {
            router.replace("/start-planning");
          }, 1400);
          return;
        }

        if (json?.status === "FAILED" || json?.status === "REFUNDED") {
          setPaymentFlowState("failed");
          setPaymentFlowMessage("Payment was not completed, so no credits were activated.");
          return;
        }

        if (json?.status === "UNKNOWN" || Date.now() - startedAt > 30000) {
          setPaymentFlowState("unknown");
          setPaymentFlowMessage("We couldn’t confirm activation yet. Please check your profile in a moment.");
          return;
        }

        timeout = setTimeout(pollStatus, 2500);
      } catch {
        if (cancelled) return;
        setPaymentFlowState("unknown");
        setPaymentFlowMessage("We couldn’t confirm activation yet. Please check your profile in a moment.");
      }
    }

    void pollStatus();

    return () => {
      cancelled = true;
      if (timeout) clearTimeout(timeout);
    };
  }, [completedPaymentId, router]);

  function tierPrice(usd: number) {
    return formatMoney(usd * (currencyState.rates[currency] || 1), currency);
  }

  return (
    <main className="relative min-h-screen overflow-hidden text-white">
      <div className="absolute inset-0 -z-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={bgUrl} alt="Gene Travel pricing background" className="h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/65 to-black" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(255,122,0,0.22),transparent_40%)]" />
      </div>

      <header className="sticky top-0 z-20 border-b border-white/10 bg-black/35 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3">
            <div
              className="h-9 w-9 rounded-full"
              style={{
                background: `linear-gradient(135deg, ${BRAND_ORANGE}, rgba(255,200,120,0.9))`,
                boxShadow: "0 10px 30px rgba(255,122,0,0.25)",
              }}
            />
            <div>
              <div className="text-[11px] uppercase tracking-[0.28em] text-white/60">Gene Travel</div>
              <div className="text-lg font-semibold">{t("pricing.headerTitle", "Pricing & Pass")}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] text-white/60">
              {currencyState.source === "live" ? "Current exchange rates" : "Estimated exchange rates"}
              {currencyState.updatedAt ? ` • ${new Date(currencyState.updatedAt).toLocaleDateString()}` : ""}
            </div>
            <div className="flex w-full items-center justify-between gap-0.5 rounded-full border border-white/10 bg-white/5 p-1 sm:w-auto sm:gap-2">
              {(["USD", "EUR", "GBP", "SAR", "AED", "EGP"] as CurrencyCode[]).map((code) => (
                <button
                  key={code} aria-pressed={currency === code}
                  onClick={() => setCurrency(code)}
                  className={`min-h-11 rounded-full px-1.5 text-xs transition sm:px-3 ${
                    currency === code ? "bg-white/10 text-white" : "text-white/70 hover:text-white"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-6xl px-5 pb-16 pt-10">
        <div className="mb-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-white/70">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: BRAND_ORANGE }} />
            {t("pricing.heroBadge", "AI trip planning")}
          </div>

          <h1 className="mt-5 text-4xl font-semibold leading-tight md:text-5xl">
            {t("pricing.heroTitle", "Choose the Gene pass that fits your trip.")}
          </h1>

          <p className="mt-4 max-w-2xl text-white/70">
            {t(
              "pricing.heroDescription",
              "Browse Ready Plans for free. Customization is free where available. Choose a paid pass to create a personalized itinerary with AI.",
            )}
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {tiers.map((tier) => {
            const rules = getPlanRules(tier.key);
            return (
              <div
                key={tier.key}
                className={`group relative flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-white/5 p-4 lg:p-6 backdrop-blur-xl transition ${
                  tier.highlight ? "border-white/20" : "border-white/10 hover:border-white/20"
                }`}
                style={{
                  boxShadow: tier.highlight
                    ? "0 25px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,122,0,0.20) inset"
                    : "0 25px 60px rgba(0,0,0,0.45)",
                  transform: "translateZ(0)",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform = "translateY(-6px) scale(1.01)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLDivElement).style.transform = "translateY(0px) scale(1)";
                }}
              >
                <div
                  className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full opacity-0 blur-3xl transition group-hover:opacity-100"
                  style={{ backgroundColor: "rgba(255,122,0,0.28)" }}
                />

                {tier.highlight ? (
                  <div className="mb-4 inline-flex self-start items-center rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/80">
                    {t("pricing.mostPopular", "Most Popular")}
                  </div>
                ) : <div aria-hidden="true" className="hidden md:block h-[42px]" />}

                <div>
                  <h3 className="text-xl font-semibold">{tier.title}</h3>
                  <p className="mt-1 text-sm text-white/80 md:min-h-[60px] lg:min-h-[40px]">{tier.tagline}</p>
                </div>

                <div className="mt-5">
                  <div className="text-3xl font-semibold xl:text-4xl">
                    {tierPrice(tier.basePriceUSD)}
                    <span className="mt-1 block text-sm font-normal text-white/80">{t("pricing.oneTime", "one-time")}</span>
                  </div>
                  <div className="mt-2 text-sm text-white/70">
                    {rules.expiresInDays} day access window
                  </div>
                </div>

                <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <div className="text-sm leading-5 text-white/90">Trip-planning credits</div>
                    <div className="mt-2 text-2xl font-semibold text-white">{rules.mainCreditsTotal}</div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                    <div className="text-sm leading-5 text-white/90">Plan-adjustment credits</div>
                    <div className="mt-2 text-2xl font-semibold text-white">{rules.editCreditsTotal}</div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4 text-sm text-white/72">
                    {statLabel(rules.whatIfFreeTotal, "free What If simulations")}
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/25 p-4 text-sm text-white/72">
                    {rules.chatMessagesTotal === null
                      ? "Companion chat anytime"
                      : rules.chatMessagesTotal === 0
                        ? "No companion chat"
                        : `${rules.chatMessagesTotal} chat messages`}
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4 text-sm text-white/72">
                  {rules.expertReviewTotal > 0
                    ? `${rules.expertReviewTotal} expert review included`
                    : "Expert review not included in this pass"}
                </div>

                <ul className="mt-6 flex-1 space-y-2 text-sm text-white/90">
                  {rules.features.slice(0, 7).map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <span className="mt-[7px] inline-block h-2 w-2 rounded-full" style={{ backgroundColor: BRAND_ORANGE }} />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4 text-xs text-white/60">
                  Check your remaining credits and pass expiry in your profile.
                </div>

                <LemonCheckoutButton
                  planId={tier.key}
                  autoStart={pendingCheckout === tier.key}
                  sourcePath="/pricing"
                  onCheckoutIntent={(selectedPlan) =>
                    trackAnalyticsEvent("package_selected", {
                      packageName: selectedPlan,
                      value: tier.basePriceUSD,
                      currency: "USD",
                      source: "pricing_page",
                    })
                  }
                  onCheckoutStarted={(selectedPlan) =>
                    trackCheckoutStart(selectedPlan, tier.basePriceUSD, "USD", {
                      provider: "lemonSqueezy",
                      source: "pricing_page",
                    })
                  }
                  className="mt-7 min-h-12 w-full rounded-2xl px-4 py-3 text-sm font-semibold transition"
                  style={{
                    background: tier.highlight
                      ? `linear-gradient(135deg, ${BRAND_ORANGE}, rgba(255,170,90,0.95))`
                      : "rgba(255,255,255,0.08)",
                    boxShadow: tier.highlight ? "0 12px 35px rgba(255,122,0,0.22)" : "0 10px 25px rgba(0,0,0,0.35)",
                  }}
                >
                  {t("pricing.payUnlock", "Get My Travel Pass")}
                </LemonCheckoutButton>

                <p className="mt-3 text-xs text-white/55">
                  Review your total before you pay at secure checkout.
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h4 className="text-lg font-semibold">{t("pricing.footerTitle", "Your travel pass")}</h4>
            <p className="mt-2 text-sm text-white/70">
              Use trip-planning credits to create itineraries and plan-adjustment credits to revise them.
            </p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
            <h4 className="text-lg font-semibold">Currencies made easier</h4>
            <p className="mt-2 text-sm text-white/70">
              Prices are set in USD. Other currencies are estimates based on available exchange rates. Check the final amount and currency at checkout.
            </p>
          </div>
        </div>
      </section>

      {paymentFlowState !== "idle" ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 px-5 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-[30px] border border-white/12 bg-black/45 p-7 text-white shadow-[0_30px_110px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-white/5">
              {paymentFlowState === "active" ? (
                <span className="text-2xl text-[#ff7a00]">✓</span>
              ) : paymentFlowState === "failed" || paymentFlowState === "unknown" ? (
                <span className="text-2xl text-[#ff7a00]">!</span>
              ) : (
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[#ff7a00]" />
              )}
            </div>

            <h2 className="mt-5 text-center text-2xl font-semibold">
              {paymentFlowState === "active"
                ? "Pass Activated"
                : paymentFlowState === "failed"
                  ? "Payment Not Completed"
                  : paymentFlowState === "unknown"
                    ? "Activation Still Processing"
                    : "Activating Your Pass"}
            </h2>

            <p className="mt-3 text-center text-sm leading-7 text-white/72">
              {paymentFlowMessage}
            </p>

            {(paymentFlowState === "failed" || paymentFlowState === "unknown") ? (
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentFlowState("idle");
                    setPaymentFlowMessage(null);
                    router.replace("/pricing");
                  }}
                  className="flex-1 rounded-2xl border border-white/12 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Stay on Pricing
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/profile")}
                  className="flex-1 rounded-2xl px-4 py-3 text-sm font-semibold text-black"
                  style={{
                    background: `linear-gradient(135deg, ${BRAND_ORANGE}, rgba(255,170,90,0.95))`,
                    boxShadow: "0 12px 35px rgba(255,122,0,0.22)",
                  }}
                >
                  Open Profile
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}
