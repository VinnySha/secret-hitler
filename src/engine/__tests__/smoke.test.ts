import { describe, expect, it } from "vitest";
import { theme } from "@/theme";

// Placeholder that proves the test runner and the "@/" alias work.
// Real engine tests arrive with build step 2.
describe("test setup", () => {
  it("runs tests and resolves the @/ alias", () => {
    expect(theme.title).toBe("Shadow Cabinet");
  });
});
