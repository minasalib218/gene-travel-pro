import { suggestionLink } from "@/lib/ready-plan-booking";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createRouteClient } from "@/lib/supabase/server";
import type { RecommendationPayload } from "@/lib/recommendation/types";
import { ANALYTICS_ANONYMOUS_COOKIE, ANALYTICS_SESSION_COOKIE, getAnalyticsLocation, parseUserAgent, recordAnalyticsEvent } from "@/lib/analytics-server";
import { tableExists } from "@/lib/prisma-safe";
import { buildDefaultReadyPlanContent } from "@/lib/ready-plan-content";
import { recordBookingClick, recordUserActivity } from "@/lib/customer-activity";
import { isIP } from "node:net";
import { isControlCentreFeatureEnabled } from "@/lib/control-centre/featureFlags";
import { findOwnedCustomerPlanItem, recordCustomerAffiliateClick } from "@/lib/control-centre/repository";
import { createTravelpayoutsPartnerLink, isTravelpayoutsProvider } from "@/lib/providers/travelpayoutsLinks";

export const dynamic = "force-dynamic";

function getBookingItemFromPayload(payload: RecommendationPayload | null | undefined, itemKey: string) {
  return payload?.summaryState?.bookingState?.items?.find((item) => item.key === itemKey) ?? null;
}

const DEFAULT_AFFILIATE_HOSTS = [
  "viator.com",
  "stay22.com",
  "booking.com",
  "aviasales.com",
  "travelpayouts.com",
  "tp.st",
  "tp.media",
  "trip.com",
  "getyourguide.com",
  "expedia.com",
  "hotels.com",
];

function isPrivateIp(hostname: string) {
  if (!isIP(hostname)) return false;
  return /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname) || hostname === "::1";
}

function approvedAffiliateHosts() {
  return [...DEFAULT_AFFILIATE_HOSTS, ...(process.env.AFFILIATE_ALLOWED_HOSTS || "").split(",")]
    .map((host) => host.trim().toLowerCase().replace(/^www\./, ""))
    .filter(Boolean);
}

function getSafeAffiliateUrl(value: string | null | undefined) {
  if (!value) return null;
  if (value.startsWith("//") || /[\r\n]/.test(value)) return null;

  try {
    const destination = new URL(value);
    if (destination.protocol !== "https:") return null;
    if (destination.username || destination.password) return null;
    const hostname = destination.hostname.toLowerCase().replace(/^www\./, "");
    if (hostname === "localhost" || hostname.endsWith(".localhost") || isPrivateIp(hostname)) return null;
    if (!approvedAffiliateHosts().some((host) => hostname === host || hostname.endsWith(`.${host}`))) return null;

    // Reject attacker-controlled nested redirect destinations. Provider search
    // parameters are allowed, but URL-shaped values must remain on approved hosts.
    for (const [, parameter] of destination.searchParams) {
      if (!/^https?:\/\//i.test(parameter)) continue;
      const nested = new URL(parameter);
      const nestedHost = nested.hostname.toLowerCase().replace(/^www\./, "");
      if (nested.protocol !== "https:" || !approvedAffiliateHosts().some((host) => nestedHost === host || nestedHost.endsWith(`.${host}`))) {
        return null;
      }
    }
    return value;
  } catch {
    return null;
  }
}

function getSafeStoredAffiliateUrl(value: string | null | undefined) {
  if (!value || value.startsWith("//") || /[\r\n]/.test(value)) return null;
  try {
    const destination = new URL(value);
    const hostname = destination.hostname.toLowerCase().replace(/^www\./, "");
    if (destination.protocol !== "https:" || destination.username || destination.password) return null;
    if (hostname === "localhost" || hostname.endsWith(".localhost") || isPrivateIp(hostname)) return null;
    return destination.toString();
  } catch {
    return null;
  }
}

function withOpaqueAffiliateSubId(value: string, provider: string | null | undefined, clickId: string) {
  const normalized = (provider || "").toLowerCase();
  // Viator product URLs are API-attributed and must be passed through unchanged.
  if (normalized.includes("viator")) return value;
  const destination = new URL(value);
  const configured = process.env[`AFFILIATE_SUBID_PARAM_${normalized.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`];
  const parameter = configured || (normalized.includes("booking") ? "label" : normalized.includes("travelpayouts") ? "sub_id" : "subid");
  destination.searchParams.set(parameter, clickId);
  return destination.toString();
}

function bookingUnavailable(req: NextRequest, resolveOnly: boolean, status = 404) {
  if (resolveOnly) {
    return NextResponse.json({ ok: false, code: "BOOKING_UNAVAILABLE" }, { status });
  }
  return NextResponse.redirect(new URL("/booking-unavailable", req.url), 302);
}

export async function GET(req: NextRequest) {
  try {
    const supabase = createRouteClient();
    const { data } = await supabase.auth.getUser();
    const userId = data?.user?.id ?? null;

    const affiliateLinkId = req.nextUrl.searchParams.get("id");
    const contentType = req.nextUrl.searchParams.get("type");
    const readyPlanItemId = req.nextUrl.searchParams.get("itemId");
    const planId = req.nextUrl.searchParams.get("planId");
    const itemKey = req.nextUrl.searchParams.get("itemKey");
    const customerPlanId = req.nextUrl.searchParams.get("customerPlanId");
    const customerItemId = req.nextUrl.searchParams.get("customerItemId");
    const resolveOnly = req.nextUrl.searchParams.get("resolve") === "1";
    const sessionId = req.cookies.get(ANALYTICS_SESSION_COOKIE)?.value || crypto.randomUUID();
    const anonymousId = req.cookies.get(ANALYTICS_ANONYMOUS_COOKIE)?.value || null;
    const { country, city } = getAnalyticsLocation(req.headers);
    const { deviceType, browser, os } = parseUserAgent(req.headers.get("user-agent"));

    if (customerPlanId || customerItemId) {
      if (!isControlCentreFeatureEnabled("bookingTracking")) {
        return bookingUnavailable(req, resolveOnly);
      }
      if (!userId) return NextResponse.json({ ok: false, code: "NOT_AUTHED" }, { status: 401 });
      if (!customerPlanId || !customerItemId) return bookingUnavailable(req, resolveOnly, 400);

      const item = await findOwnedCustomerPlanItem({ userId, planId: customerPlanId, itemId: customerItemId }).catch(() => null);
      const destinationUrl = getSafeStoredAffiliateUrl(item?.deeplink);
      if (!item || !destinationUrl) return bookingUnavailable(req, resolveOnly);

      const click = await recordCustomerAffiliateClick({
        userId,
        planId: customerPlanId,
        itemId: customerItemId,
        provider: item.provider || "affiliate",
        sourcePage: req.headers.get("referer"),
        sessionId,
        affiliateProgram: item.provider || "affiliate",
      });
      if (!click) return bookingUnavailable(req, resolveOnly);

      await recordAnalyticsEvent({
        userId,
        anonymousId,
        sessionId,
        eventName: "affiliate_clicked",
        eventCategory: "commerce",
        pagePath: "/api/affiliate/redirect",
        referrer: req.headers.get("referer"),
        country,
        city,
        deviceType,
        browser,
        os,
        metadata: { planId: customerPlanId, itemId: customerItemId, provider: item.provider || "affiliate" },
      });
      await recordAnalyticsEvent({
        userId,
        anonymousId,
        sessionId,
        eventName: "affiliate_redirect_created",
        eventCategory: "commerce",
        pagePath: "/api/affiliate/redirect",
        referrer: req.headers.get("referer"),
        country,
        city,
        deviceType,
        browser,
        os,
        metadata: { planId: customerPlanId, itemId: customerItemId, provider: item.provider || "affiliate" },
      });

      if (resolveOnly) return NextResponse.json({ ok: true, clickId: click.clickId });
      const trackedDestination = isTravelpayoutsProvider(item.provider)
        ? await createTravelpayoutsPartnerLink({ url: destinationUrl, subId: click.clickId })
        : withOpaqueAffiliateSubId(destinationUrl, item.provider, click.clickId);
      return NextResponse.redirect(getSafeStoredAffiliateUrl(trackedDestination) || destinationUrl, { status: 302 });
    }

    if (readyPlanItemId) {
      const [readyPlanId, ...parts] = readyPlanItemId.split(":");
      const contentItemId=parts.join(":");
      if (!readyPlanId || !contentItemId) {
        return bookingUnavailable(req, resolveOnly, 400);
      }

      const itemRecord = await prisma.readyPlanItem
        .findUnique({
          where: { id: contentItemId },
          select: {
            id: true,
            title: true,
            type: true,
            affiliateUrl: true,
            day: {
              select: {
                readyPlan: {
                  select: {
                    id: true,
                    slug: true,
                    title: true,
                    status: true,
                  },
                },
              },
            },
          },
        })
        .catch(() => null);

      if (itemRecord) {
        const itemPlan = itemRecord.day?.readyPlan;
        const destinationUrl = getSafeStoredAffiliateUrl(itemRecord.affiliateUrl);

        if (!itemPlan || itemPlan.id !== readyPlanId || itemPlan.status !== "PUBLISHED" || !destinationUrl) {
          return bookingUnavailable(req, resolveOnly);
        }

        const metadata = {
          contentType: "ready-plan-item",
          readyPlanId,
          contentItemId,
          itemRecordId: itemRecord.id,
          slug: itemPlan.slug,
          title: itemPlan.title,
          itemTitle: itemRecord.title,
          itemType: itemRecord.type,
        };

        await (prisma as any).trafficEvent
          ?.create({
            data: {
              userId,
              path: `/api/affiliate/redirect`,
              source: "ready-plan-item",
              eventType: "AFFILIATE_BOOKING_CLICK",
              metadata,
            },
          })
          ?.catch(() => null);

        await recordBookingClick({
          userId,
          readyPlanId,
          readyPlanItemId: itemRecord.id,
          provider: "ready-plan",
          itemName: itemRecord.title,
          itemType: itemRecord.type,
          destination: itemPlan.title,
          metadata,
        });
        await recordUserActivity({
          userId,
          event: "BOOK_NOW_CLICKED",
          entityType: "READY_PLAN_ITEM",
          entityId: itemRecord.id,
          metadata,
        });

        await recordAnalyticsEvent({
          userId: userId ?? undefined,
          anonymousId,
          sessionId,
          eventName: "booking_link_clicked",
          eventCategory: "commerce",
          pagePath: "/api/affiliate/redirect",
          referrer: req.headers.get("referer"),
          country,
          city,
          deviceType,
          browser,
          os,
          metadata,
        });

        if (resolveOnly) return NextResponse.json({ ok: true });
        return NextResponse.redirect(destinationUrl, { status: 302 });
      }

      const plan = await prisma.readyPlan.findUnique({
        where: { id: readyPlanId },
        select: {
          id: true,
          slug: true,
          title: true,
          subtitle: true,
          destination: true,
          daysCount: true,
          heroImage: true,
          coverImage: true,
          priceFrom: true,
          currency: true,
          status: true,
          daysJson: true,
          contentJson: true,
          style: true,
        },
      }).catch(() => null);

      if (!plan || plan.status !== "PUBLISHED") {
        return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
      }

      const content = buildDefaultReadyPlanContent({
        title: plan.title,
        subtitle: plan.subtitle,
        destination: plan.destination,
        daysCount: plan.daysCount,
        heroImage: plan.heroImage,
        coverImage: plan.coverImage,
        currency: plan.currency,
        priceFrom: plan.priceFrom,
        style: (plan as any).style,
        daysJson: plan.daysJson,
        contentJson: (plan as any).contentJson,
      });

      const suggestion = contentItemId.startsWith("suggestion/")
        ? content.days.flatMap(day=>day.suggestions).find(s=>"suggestion/"+s.id===contentItemId) : undefined;
      const item = suggestion
        ? {type:"suggestion",title:suggestion.title,deeplink:suggestionLink(suggestion)}
        : content.days.flatMap(day=>day.timelineItems).find(entry=>entry.id===contentItemId && entry.showButton !== false);
      const destinationUrl = getSafeStoredAffiliateUrl(item?.deeplink);
      if (!item || !destinationUrl) {
        return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
      }

      const metadata = {
        contentType: "ready-plan-item",
        readyPlanId,
        contentItemId,
        slug: plan.slug,
        title: plan.title,
        itemTitle: item.title,
        itemType: item.type,
      };

      await (prisma as any).trafficEvent
        ?.create({
          data: {
            userId,
            path: `/api/affiliate/redirect`,
            source: "ready-plan-item",
            eventType: "AFFILIATE_BOOKING_CLICK",
            metadata,
          },
        })
        ?.catch(() => null);

      await recordBookingClick({
        userId,
        readyPlanId,
        readyPlanItemId: contentItemId,
        provider: "ready-plan",
        itemName: item.title,
        itemType: item.type,
        destination: plan.destination,
        metadata,
      });
      await recordUserActivity({
        userId,
        event: "BOOK_NOW_CLICKED",
        entityType: "READY_PLAN_ITEM",
        entityId: contentItemId,
        metadata,
      });

      await recordAnalyticsEvent({
        userId: userId ?? undefined,
        anonymousId,
        sessionId,
        eventName: "booking_link_clicked",
        eventCategory: "commerce",
        pagePath: "/api/affiliate/redirect",
        referrer: req.headers.get("referer"),
        country,
        city,
        deviceType,
        browser,
        os,
        metadata,
      });

      if (resolveOnly) return NextResponse.json({ ok: true });
      return NextResponse.redirect(destinationUrl, { status: 302 });
    }

    if (affiliateLinkId && ["destination", "offer", "event", "ready-plan"].includes(contentType || "")) {
      let linkUrl = "";
      let metadata: Record<string, unknown> = { contentType, affiliateLinkId };

      if (contentType === "destination") {
        const destination = await prisma.destination.findUnique({ where: { id: affiliateLinkId } }).catch(() => null);
        if (!destination || destination.status !== "published" || !destination.affiliateLink) {
          return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
        }
        linkUrl = destination.affiliateLink;
        metadata = { ...metadata, slug: destination.slug, title: destination.title };
      } else if (contentType === "offer") {
        const offer = await prisma.offer.findUnique({ where: { id: affiliateLinkId } }).catch(() => null);
        if (!offer || offer.status !== "published" || !offer.affiliateLink) {
          return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
        }
        linkUrl = offer.affiliateLink;
        metadata = { ...metadata, slug: offer.slug, title: offer.title };
      } else if (contentType === "event") {
        const event = await prisma.event.findUnique({ where: { id: affiliateLinkId } }).catch(() => null);
        if (!event || event.status !== "published" || !event.affiliateLink) {
          return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
        }
        linkUrl = event.affiliateLink;
        metadata = { ...metadata, slug: event.slug, title: event.title };
      } else if (contentType === "ready-plan") {
        const includeLinks = await tableExists("ready_plan_links");
        const plan = await (includeLinks
          ? prisma.readyPlan.findUnique({
              where: { id: affiliateLinkId },
              include: { links: { orderBy: { sortOrder: "asc" } } },
            })
          : prisma.readyPlan.findUnique({
              where: { id: affiliateLinkId },
            })).catch(() => null);
        const firstLink = Array.isArray((plan as any)?.links)
          ? (plan as any).links.find((entry: any) => Boolean(entry?.deeplink))
          : null;
        if (!plan || plan.status !== "PUBLISHED" || !firstLink?.deeplink) {
          return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
        }
        linkUrl = firstLink.deeplink;
        metadata = { ...metadata, slug: plan.slug, title: plan.title };
      }

      await (prisma as any).trafficEvent
        ?.create({
          data: {
            userId,
            path: `/api/affiliate/redirect`,
            source: contentType || "affiliate",
            eventType: "AFFILIATE_BOOKING_CLICK",
            metadata,
          },
        })
        ?.catch(() => null);

      await recordBookingClick({
        userId,
        readyPlanId: contentType === "ready-plan" ? affiliateLinkId : null,
        provider: contentType || "affiliate",
        itemName: String((metadata as any).title || contentType || "Affiliate booking"),
        itemType: contentType || "affiliate",
        destination: String((metadata as any).slug || ""),
        metadata,
      });
      await recordUserActivity({
        userId,
        event: "BOOK_NOW_CLICKED",
        entityType: String(contentType || "AFFILIATE").toUpperCase(),
        entityId: affiliateLinkId,
        metadata,
      });

      await recordAnalyticsEvent({
        userId: userId ?? undefined,
        anonymousId,
        sessionId,
        eventName: "booking_link_clicked",
        eventCategory: "commerce",
        pagePath: "/api/affiliate/redirect",
        referrer: req.headers.get("referer"),
        country,
        city,
        deviceType,
        browser,
        os,
        metadata,
      });

      const destinationUrl = getSafeStoredAffiliateUrl(linkUrl);
      if (!destinationUrl) {
        return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 400 });
      }

      if (resolveOnly) return NextResponse.json({ ok: true });
      return NextResponse.redirect(destinationUrl, { status: 302 });
    }

    if (affiliateLinkId) {
      const link = await (prisma as any).affiliateLink?.findUnique?.({ where: { id: affiliateLinkId } }).catch(() => null);
      if (!link || link.status !== "ACTIVE" || !link.url) {
        return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
      }

      await (prisma as any).trafficEvent
        ?.create({
          data: {
            userId,
            path: `/api/affiliate/redirect`,
            source: link.provider || "affiliate",
            eventType: "AFFILIATE_BOOKING_CLICK",
            metadata: {
              affiliateLinkId: link.id,
              category: link.category,
              destination: link.destination ?? null,
            },
          },
        })
        ?.catch(() => null);

      await recordAnalyticsEvent({
        userId: userId ?? undefined,
        anonymousId,
        sessionId,
        eventName: "booking_link_clicked",
        eventCategory: "commerce",
        pagePath: "/api/affiliate/redirect",
        referrer: req.headers.get("referer"),
        country,
        city,
        deviceType,
        browser,
        os,
        metadata: {
          affiliateLinkId: link.id,
          category: link.category,
          destination: link.destination ?? null,
          provider: link.provider || "affiliate",
        },
      });

      const destinationUrl = getSafeStoredAffiliateUrl(link.url);
      if (!destinationUrl) {
        return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 400 });
      }

      if (resolveOnly) {
        return NextResponse.json({ ok: true });
      }

      return NextResponse.redirect(destinationUrl, { status: 302 });
    }

    if (!planId || !itemKey) {
      return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 400 });
    }

    if (!userId) {
      return NextResponse.json({ ok: false, message: "Please sign in to continue booking." }, { status: 401 });
    }

    const plan = await prisma.plan.findFirst({
      where: {
        id: planId,
        userId,
      },
      select: {
        id: true,
        summaryJson: true,
      },
    });

    if (!plan) {
      return NextResponse.json({ ok: false, message: "Booking item could not be verified for this trip." }, { status: 404 });
    }

    const summaryJson = (plan.summaryJson as Record<string, any> | null) ?? {};
    const payload = (summaryJson.payload ?? null) as RecommendationPayload | null;
    const bookingItem = getBookingItemFromPayload(payload, itemKey);

    if (!bookingItem) {
      return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
    }

    const bookingReference = (bookingItem as any).bookingReference;
    const provider = bookingItem.affiliateProvider || bookingItem.provider || "affiliate";
    const sourceUrl = bookingReference?.sourceUrl ?? bookingItem.affiliateRedirectUrl;
    const convertedUrl =
      sourceUrl && isTravelpayoutsProvider(provider)
        ? await createTravelpayoutsPartnerLink({
            url: sourceUrl,
            subId: `${planId}:${itemKey}`,
          })
        : sourceUrl;
    const destinationUrl =
      sourceUrl && convertedUrl && convertedUrl !== sourceUrl
        ? getSafeStoredAffiliateUrl(convertedUrl)
        : getSafeAffiliateUrl(convertedUrl);
    if (!destinationUrl) {
      return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 404 });
    }

    await (prisma as any).trafficEvent
      ?.create({
        data: {
        userId,
          path: `/api/affiliate/redirect`,
          source: bookingItem.affiliateProvider || bookingItem.provider || "affiliate",
          eventType: "AFFILIATE_BOOKING_CLICK",
          metadata: {
            planId,
            itemKey,
            itemId: bookingItem.id,
            itemType: bookingItem.type,
            destinationId: bookingItem.destinationId ?? null,
          },
        },
      })
      ?.catch(() => null);

    await recordAnalyticsEvent({
        userId,
      anonymousId,
      sessionId,
      eventName: "booking_link_clicked",
      eventCategory: "commerce",
      pagePath: "/api/affiliate/redirect",
      referrer: req.headers.get("referer"),
      country,
      city,
      deviceType,
      browser,
      os,
      metadata: {
        planId,
        itemKey,
        itemId: bookingItem.id,
        itemType: bookingItem.type,
        destinationId: bookingItem.destinationId ?? null,
        provider: bookingItem.affiliateProvider || bookingItem.provider || "affiliate",
      },
    });

    await recordBookingClick({
      userId,
      planId,
      planItemId: String((bookingItem as any).id ?? itemKey),
      provider: bookingItem.affiliateProvider || bookingItem.provider || "affiliate",
      providerItemId: (bookingItem as any).providerId ?? null,
      itemName: (bookingItem as any).title || (bookingItem as any).name || itemKey,
      itemType: bookingItem.type,
      destination: bookingItem.destinationId ?? null,
      metadata: {
        planId,
        itemKey,
        itemId: bookingItem.id,
        itemType: bookingItem.type,
        destinationId: bookingItem.destinationId ?? null,
        provider: bookingItem.affiliateProvider || bookingItem.provider || "affiliate",
      },
    });
    await recordUserActivity({
      userId,
      event: "BOOK_NOW_CLICKED",
      entityType: "PLAN_ITEM",
      entityId: String((bookingItem as any).id ?? itemKey),
      metadata: {
        planId,
        itemKey,
        itemId: bookingItem.id,
        itemType: bookingItem.type,
      },
    });

    if (resolveOnly) {
      return NextResponse.json({ ok: true });
    }

    return NextResponse.redirect(destinationUrl, { status: 302 });
  } catch (error) {
    console.error("affiliate redirect error", error);
    return NextResponse.json({ ok: false, message: "Booking link is not available yet. Please try another option." }, { status: 500 });
  }
}
