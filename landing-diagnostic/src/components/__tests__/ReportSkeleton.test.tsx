import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ReportSkeleton from "@/components/ReportSkeleton";

describe("ReportSkeleton", () => {
  it("renders the skeleton with shimmer elements", () => {
    const { container } = render(<ReportSkeleton />);
    expect(container.querySelectorAll(".shimmer").length).toBeGreaterThan(0);
  });
});