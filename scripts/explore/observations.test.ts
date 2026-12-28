// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  dashboardLoadFailed,
  failedFrames,
  isHostDashboard,
  isServerError,
  responseStatuses,
  saveConflicted,
  tabBarIsWhole,
  tabBars,
} from "./observations";

/** A page with `body` as its markup. */
function page(body: string): Document {
  document.body.innerHTML = body;
  return document;
}

/** A Dashboard's tab bar listing `names`, with `shown` marked current. */
function tabBar(names: string[], shown?: string): string {
  const items = names
    .map(
      (name) =>
        `<li data-movable="${name}"><button ${name === shown ? 'aria-current="page"' : ""}>${name}</button></li>`
    )
    .join("");
  return `<nav aria-label="Tabs"><ul>${items}<li><button>Add tab</button></li></ul></nav>`;
}

/** A Frame titled `title` with `body` inside. */
function frame(title: string, body: string): string {
  const id = `title-${title.replaceAll(" ", "-")}`;
  return `<article aria-labelledby="${id}"><h3 id="${id}">${title}</h3>${body}</article>`;
}

const dashboard = (inner: string) =>
  `<section aria-label="Dashboard">${inner}</section>`;

describe("tabBars", () => {
  it("counts each Dashboard's Tabs and the one shown, not Add tab", () => {
    const doc = page(
      dashboard(tabBar(["Operations", "Finance"], "Finance")) +
        dashboard(tabBar(["Overview"], "Overview"))
    );
    expect(tabBars(doc)).toEqual([
      { tabs: 2, shown: 1 },
      { tabs: 1, shown: 1 },
    ]);
  });

  it("leaves out the inert copy that keeps a dragged Tab's place", () => {
    const doc = page(dashboard(tabBar(["Operations", "Finance"], "Finance")));
    const dragged = doc.querySelector('[data-movable="Finance"]') as Element;
    const copy = dragged.cloneNode(true) as Element;
    copy.setAttribute("inert", "true");
    dragged.after(copy);

    expect(tabBars(doc)).toEqual([{ tabs: 2, shown: 1 }]);
  });

  it("reads no tab bar outside a Dashboard", () => {
    expect(tabBars(page(tabBar(["Operations"], "Operations")))).toEqual([]);
  });

  it("reads a tab bar with no Tab shown", () => {
    expect(tabBars(page(dashboard(tabBar(["Operations"]))))).toEqual([
      { tabs: 1, shown: 0 },
    ]);
  });
});

describe("tabBarIsWhole", () => {
  it.each([
    [{ tabs: 1, shown: 1 }, true],
    [{ tabs: 3, shown: 1 }, true],
    [{ tabs: 0, shown: 0 }, false],
    [{ tabs: 0, shown: 1 }, false],
    [{ tabs: 2, shown: 0 }, false],
    [{ tabs: 2, shown: 2 }, false],
  ])("%o is whole: %s", (bar, whole) => {
    expect(tabBarIsWhole(bar)).toBe(whole);
  });
});

describe("failedFrames", () => {
  it("names each Frame that failed to load or to refresh", () => {
    const doc = page(
      dashboard(
        frame("Open tasks", "<p>2</p>") +
          frame("Task board", "<p>This widget could not load.</p>") +
          frame(
            "Tasks done",
            "<p>5</p><p>Could not refresh: this data may be out of date.</p>"
          )
      )
    );
    expect(failedFrames(doc)).toEqual(["Task board", "Tasks done"]);
  });

  it("finds nothing when every Frame loaded", () => {
    const doc = page(dashboard(frame("Open tasks", "<p>2</p>")));
    expect(failedFrames(doc)).toEqual([]);
  });

  it("ignores a failure outside a Dashboard", () => {
    const doc = page(frame("Open tasks", "<p>This widget could not load.</p>"));
    expect(failedFrames(doc)).toEqual([]);
  });

  it("names a Frame without a title as untitled", () => {
    const doc = page(
      dashboard("<article><p>This widget could not load.</p></article>")
    );
    expect(failedFrames(doc)).toEqual(["(untitled)"]);
  });

  it("names a Frame as untitled when its title is missing or blank", () => {
    const doc = page(
      dashboard(
        '<article aria-labelledby="gone"><p>This widget could not load.</p></article>' +
          frame(" ", "<p>This widget could not load.</p>")
      )
    );
    expect(failedFrames(doc)).toEqual(["(untitled)", "(untitled)"]);
  });
});

describe("dashboardLoadFailed", () => {
  it("finds a Dashboard that could not load", () => {
    const doc = page(dashboard("<p>Your Dashboard could not be loaded.</p>"));
    expect(dashboardLoadFailed(doc)).toBe(true);
  });

  it("finds nothing on a Dashboard that loaded", () => {
    const doc = page(dashboard(tabBar(["Operations"], "Operations")));
    expect(dashboardLoadFailed(doc)).toBe(false);
  });

  it("ignores the words outside a Dashboard", () => {
    const doc = page("<p>Your Dashboard could not be loaded.</p>");
    expect(dashboardLoadFailed(doc)).toBe(false);
  });
});

describe("saveConflicted", () => {
  it("finds the conflict dialog", () => {
    const doc = page(
      dashboard(
        "<dialog open><h2>Your Dashboard changed somewhere else</h2></dialog>"
      )
    );
    expect(saveConflicted(doc)).toBe(true);
  });

  it("finds nothing on a Dashboard that loaded", () => {
    const doc = page(dashboard(tabBar(["Operations"], "Operations")));
    expect(saveConflicted(doc)).toBe(false);
  });

  it("ignores the words outside a Dashboard", () => {
    const doc = page("<h2>Your Dashboard changed somewhere else</h2>");
    expect(saveConflicted(doc)).toBe(false);
  });
});

describe("isHostDashboard", () => {
  it.each([
    ["Dashboard", true],
    [" Dashboard ", true],
    ["Widget states", false],
    ["Tasks", false],
  ])("a page headed %o is the host's Dashboard: %s", (heading, expected) => {
    expect(isHostDashboard(page(`<main><h1>${heading}</h1></main>`))).toBe(
      expected
    );
  });

  it("is not a page without a heading in its main", () => {
    expect(isHostDashboard(page("<h1>Dashboard</h1><main></main>"))).toBe(
      false
    );
  });
});

describe("responseStatuses", () => {
  /** A page's performance timeline: `entries` by their type. */
  function timeline(entries: Record<string, object[]>): Performance {
    return {
      getEntriesByType: (type: string) => entries[type] ?? [],
    } as unknown as Performance;
  }

  it("reads the page's status, then each fetch's", () => {
    const performance = timeline({
      navigation: [{ responseStatus: 200 }],
      resource: [{ responseStatus: 403 }, { responseStatus: 502 }],
    });
    expect(responseStatuses(performance)).toEqual([200, 403, 502]);
  });

  it("reads a response whose status was not read as 0", () => {
    const performance = timeline({ resource: [{}, { responseStatus: "500" }] });
    expect(responseStatuses(performance)).toEqual([0, 0]);
  });

  it("reads nothing before the page has answered", () => {
    expect(responseStatuses(timeline({}))).toEqual([]);
  });
});

describe("isServerError", () => {
  it.each([
    [0, false],
    [200, false],
    [400, false],
    [404, false],
    [499, false],
    [500, true],
    [503, true],
  ])("status %o is a server error: %s", (status, expected) => {
    expect(isServerError(status)).toBe(expected);
  });
});
