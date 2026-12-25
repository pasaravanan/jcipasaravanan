import { describe, expect, it } from "vitest";
import {
  matchAutomationKeyword,
  renderDmTemplate,
  shouldFlagManualReview,
} from "@/lib/instagramAutomation";

describe("Instagram Automation Helpers", () => {
  it("matches English and Tamil keywords case-insensitively", () => {
    const keywords = ["PLAN", "DETAILS", "PREMIUM", "விவரம்", "திட்டம்"];
    expect(matchAutomationKeyword("please share plan details", keywords, "contains")).toBe("PLAN");
    expect(matchAutomationKeyword("indha பாலிசி விவரம் venum", keywords, "contains")).toBe("விவரம்");
    expect(matchAutomationKeyword("nice video sir", keywords, "contains")).toBeNull();
  });

  it("supports exact and whole-word matching", () => {
    expect(matchAutomationKeyword("PLAN", ["PLAN"], "exact")).toBe("PLAN");
    expect(matchAutomationKeyword("my plan", ["PLAN"], "exact")).toBeNull();
    expect(matchAutomationKeyword("explanation please", ["PLAN"], "word")).toBeNull();
    expect(matchAutomationKeyword("Tell me the plan!", ["PLAN"], "word")).toBe("PLAN");
  });

  it("renders DM template variables cleanly", () => {
    const out = renderDmTemplate("Vanakkam {{username}}! Plan: {{policy_name}} ({{plan_number}}) — {{contact_whatsapp}}", {
      username: "arun",
      policy_name: "Jeevan Anand",
      plan_number: "915",
      contact_whatsapp: "+91 98423 62462",
    });
    expect(out).toBe("Vanakkam arun! Plan: Jeevan Anand (915) — +91 98423 62462");
  });

  it("flags uncertain or low-confidence AI analyses for manual review", () => {
    expect(shouldFlagManualReview(null, 0.95)).toBe(true);
    expect(shouldFlagManualReview("Jeevan Anand", 0.65)).toBe(true);
    expect(shouldFlagManualReview("Jeevan Anand", 0.80, 4)).toBe(true);
    expect(shouldFlagManualReview("Jeevan Anand", 0.90, 1)).toBe(false);
  });
});
