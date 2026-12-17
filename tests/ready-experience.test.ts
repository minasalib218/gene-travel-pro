import assert from "node:assert/strict";
import test from "node:test";
import { staysFor, eligible, amount, costChange, emptyChoices } from "../src/lib/ready-experience.ts";
import { getReadyPlanBookableItems, suggestionLink } from "../src/lib/ready-plan-booking.ts";
import type { ReadyPlanContent, ReadyPlanDayContent } from "../src/lib/ready-plan-content";

test("stays count nights between check-in and check-out, with explicit overrides", () => {
  const days = [
    { dayNumber: 1, timelineItems: [{ type: "hotel", title: "Check in" }] },
    { dayNumber: 4, timelineItems: [{ type: "hotel", title: "Check out" }] },
  ] as ReadyPlanDayContent[];
  assert.equal(staysFor(days).length, 1);
  assert.equal(staysFor(days)[0].nights, 3);
  assert.equal(staysFor(days.slice(0, 1))[0].nights, undefined);
  days[0].timelineItems[0].stayNights = 2;
  assert.equal(staysFor(days)[0].nights, 2);
});
test("replacement respects the slot and changes only comparable amounts", () => {
  const day = {
    timelineItems: [{ type: "activity", title: "Walk", price: "$51", id: "a" }],
    suggestions: [{ id: "b", title: "Boat", price: "$86", replaceItemId: "a" }],
  } as ReadyPlanDayContent;
  assert(!eligible({ ...day.timelineItems[0], id: "c" }, day.suggestions[0]));
  assert.equal(
    costChange([day], { ...emptyChoices, swaps: { a: "b" } }, "USD", "$100"),
    "Estimated trip cost · USD 135",
  );
  assert.equal(amount("€10", "USD"), null);
  assert.equal(amount("$10–20"), null);
  assert.equal(day.timelineItems[0].title, "Walk");
});
test("legacy suggestions match stored links by day, title and type, never by position", () => {
  const url = "https://example.org/book";
  const suggestion = { title: "Walk", id: "w", duration: url };
  const content = {
    days: [{ dayNumber: 2, timelineItems: [], suggestions: [suggestion] }],
  } as ReadyPlanContent;
  assert.equal(suggestionLink(content.days[0].suggestions[0]), url);
  const rows = [
    {
      dayNumber: 2,
      itemRecords: ["Other", "Walk"].map((title) => ({
        id: title,
        type: "suggestion",
        title,
        affiliateUrl: url,
      })),
    },
  ];
  assert.equal(getReadyPlanBookableItems(content, rows).recordIdsByContentId["suggestion/w"], "Walk");
});
