import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { Dashboard } from "@arun-orbitronai/analytics-dashboard";

afterEach(cleanup);

describe("<Dashboard>", () => {
  it("renders a Dashboard region inside the framework root", () => {
    render(<Dashboard />);

    const dashboard = screen.getByRole("region", { name: "Dashboard" });
    expect(dashboard.classList.contains("ad-root")).toBe(true);
  });

  it("says plainly that it has no widgets yet", () => {
    render(<Dashboard />);

    expect(screen.getByText("No widgets yet.")).toBeTruthy();
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<Dashboard />);

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
