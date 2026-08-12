import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Pipeline from "@/components/Pipeline";

describe("Pipeline", () => {
  it("labels all four steps", () => {
    render(<Pipeline step={0} label="Fetching the page" />);
    for (const name of ["Fetching", "Analyzing", "Scoring", "Screenshot"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
  });

  it("marks the active step and done steps", () => {
    const { container } = render(<Pipeline step={2} label="Scoring the four dimensions" />);
    const steps = container.querySelectorAll(".step");
    expect(steps[0].className).toContain("step--done");
    expect(steps[1].className).toContain("step--done");
    expect(steps[2].className).toContain("step--active");
    expect(steps[3].className).toContain("step--pending");
  });

  it("shows the live label", () => {
    render(<Pipeline step={0} label="Fetching the page" />);
    expect(screen.getByText(/Fetching the page/)).toBeTruthy();
  });

  it("marks the active step as error state", () => {
    const { container } = render(<Pipeline step={1} errored label="Analyzing" />);
    const steps = container.querySelectorAll(".step");
    expect(steps[1].className).toContain("step--error");
  });
});