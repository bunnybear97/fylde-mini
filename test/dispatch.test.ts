import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });
  // Add your own tests below (summer time, exactly 12:00, ...).

  it("exactly 12:00 UK time counts as afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:00:00Z"))).toBe("2027-01-12");
  });
  it("one minute before midday goes out the same day", () => {
    expect(nextDispatchDate(new Date("2027-01-11T11:59:00Z"))).toBe("2027-01-11");
  });
  it("summer time: 11:30 UTC is 12:30 BST, so next day", () => {
    expect(nextDispatchDate(new Date("2027-07-12T11:30:00Z"))).toBe("2027-07-13");
  });
  it("summer time: 10:30 UTC is 11:30 BST, so same day", () => {
    expect(nextDispatchDate(new Date("2027-07-12T10:30:00Z"))).toBe("2027-07-12");
  });
  it("uses the UK date, not the UTC date, just after midnight BST", () => {
    // 23:30 UTC on Sunday is 00:30 BST on Monday morning
    expect(nextDispatchDate(new Date("2027-07-11T23:30:00Z"))).toBe("2027-07-12");
  });
  it("handles the clocks going forward weekend (28 March 2027)", () => {
    expect(nextDispatchDate(new Date("2027-03-27T12:00:00Z"))).toBe("2027-03-29");
  });
  it("handles the clocks going back weekend (31 October 2027)", () => {
    expect(nextDispatchDate(new Date("2027-10-29T13:00:00Z"))).toBe("2027-11-01");
  });
  it("a morning approval on a closed weekday waits for the next open day", () => {
    expect(nextDispatchDate(new Date("2026-12-24T09:00:00Z"), XMAS)).toBe("2026-12-29");
  });
  it("skips a closure that falls on the next working day", () => {
    expect(nextDispatchDate(new Date("2026-12-30T13:00:00Z"), XMAS)).toBe("2027-01-04");
  });
  it("Friday morning goes out the same day", () => {
    expect(nextDispatchDate(new Date("2027-01-15T08:00:00Z"))).toBe("2027-01-15");
  });
  it("rejects an invalid date", () => {
    expect(() => nextDispatchDate(new Date("not a date"))).toThrow(RangeError);
  });
});
