import { describe, expect, it } from "vitest";
import {
  factCheckPwpRecord,
  stateCodeForName,
} from "../real-pwp-fact-check";

describe("real PWP fact checks", () => {
  it("maps source state names to standard state codes", () => {
    expect(stateCodeForName("Maharashtra")).toBe("MH");
    expect(stateCodeForName("Daman & Diu")).toBe("DD");
    expect(stateCodeForName("Unknown")).toBeNull();
  });

  it("marks valid source records without GSTIN as unverifiable", () => {
    expect(
      factCheckPwpRecord({
        unitName: "Example Plastic Works",
        address: "Industrial Estate, Chennai 600098",
        state: "Tamil Nadu",
      }),
    ).toMatchObject({
      stateCode: "TN",
      status: "unverifiable",
      notes: "No GSTIN in source; GSTN status could not be cross-referenced.",
    });
  });

  it("flags invalid names, addresses, states, and source duplicates", () => {
    expect(
      factCheckPwpRecord({
        unitName: "X",
        address: "",
        state: "Unknown",
        duplicate: true,
      }).status,
    ).toBe("discrepancy");
  });

  it("only marks records verified when their provided GSTIN is active", () => {
    expect(
      factCheckPwpRecord({
        unitName: "Example Plastic Works",
        address: "Industrial Estate, Chennai 600098",
        state: "Tamil Nadu",
        gstin: "33AAAAA0000A1Z5",
        gstStatus: "Active",
      }).status,
    ).toBe("verified");
  });
});
