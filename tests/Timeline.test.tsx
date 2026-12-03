import { Profiler } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { createTimeline } from "../src/store.js";
import { Timeline } from "../src/Timeline.js";
import type { Lane } from "../src/lanes.js";

// (moved from Debrief's tests/views.test.tsx when the timeline became this package)

describe("the timeline", () => {
  it("moves the playhead and the pointer without a React render or a lane redrawn", () => {
    const tl = createTimeline(500);
    const draw = vi.fn();
    const lanes: Lane[] = [{ id: "a", label: "a lane", height: 20, draw }];
    let commits = 0;
    render(
      <Profiler id="tl" onRender={() => commits++}>
        <Timeline tl={tl} lanes={lanes} format={String} />
      </Profiler>,
    );
    const mounted = commits;
    const drawn = draw.mock.calls.length;
    expect(drawn).toBeGreaterThan(0);

    act(() => {
      for (let t = 0; t < 300; t++) {
        tl.seek(t);
        tl.set({ hover: t + 0.5 });
      }
    });
    expect(commits).toBe(mounted);
    expect(draw.mock.calls.length).toBe(drawn);

    // a zoom is a new view: the lanes draw it, still without React
    act(() => tl.zoom(0.5, 250));
    expect(draw.mock.calls.length).toBe(drawn + 1);
    expect(commits).toBe(mounted);
  });

  it("reads the time under a still pointer when the view moves under it", () => {
    const tl = createTimeline(500);
    const lanes: Lane[] = [{ id: "a", label: "a lane", height: 20, draw: () => {}, describe: (t) => `at ${t}` }];
    const { container } = render(<Timeline tl={tl} lanes={lanes} format={(t) => `tick ${t}`} />);
    const overlay = container.querySelector<HTMLCanvasElement>(".tl-overlay")!;
    overlay.getBoundingClientRect = () => ({ left: 0, top: 0, width: 500, height: 20, right: 500, bottom: 20, x: 0, y: 0, toJSON: () => ({}) });
    const tip = container.querySelector<HTMLElement>(".tl-tip")!;

    // the pointer at 100px over the whole timeline: 100
    fireEvent.pointerMove(overlay, { clientX: 100, clientY: 10 });
    expect(tip).toHaveTextContent("tick 100");

    // the view moves on (as the n key or playback moves it) and the pointer doesn't: the tick under it now
    act(() => tl.set({ from: 200, to: 300 }));
    expect(Math.floor(tl.get().hover!)).toBe(220);
    expect(tip).toHaveTextContent("tick 220");
    expect(tip).toHaveTextContent("a lane: at 220");

    // gone once the pointer leaves, and a later move of the view doesn't bring it back
    fireEvent.pointerLeave(overlay);
    act(() => tl.set({ from: 0, to: 500 }));
    expect(tl.get().hover).toBeNull();
    expect(tip).not.toBeVisible();
  });

  it("zooms with the wheel", () => {
    const tl = createTimeline(500);
    const { container } = render(<Timeline tl={tl} lanes={[]} format={String} />);
    fireEvent.wheel(container.querySelector(".tl-overlay")!, { deltaY: -300 });
    expect(tl.get().to - tl.get().from).toBeLessThan(500);
  });
});


describe("many lanes, and a ruler of one's own", () => {
  it("counts the ruler in the grid's steps", () => {
    const tl = createTimeline(384 * 16);
    const format = vi.fn((t: number) => `bar ${t / 384 + 1}`);
    render(<Timeline tl={tl} lanes={[]} format={format} grid={(raw) => 384 * 2 ** Math.max(0, Math.ceil(Math.log2(raw / 384)))} />);
    const labelled = format.mock.calls.map(([t]) => t);
    expect(labelled.length).toBeGreaterThan(1);
    expect(labelled.every((t) => t % 384 === 0)).toBe(true);
  });

  it("draws a lane only while it's on screen, and the view it missed once it's back", () => {
    const seen = new Map<Element, (es: { isIntersecting: boolean }[]) => void>();
    globalThis.IntersectionObserver = class {
      constructor(private fn: (es: { isIntersecting: boolean }[]) => void) {}
      observe(el: Element) {
        seen.set(el, this.fn);
      }
      disconnect() {}
    } as never;
    try {
      const tl = createTimeline(500);
      const near = vi.fn(), far = vi.fn();
      const { container } = render(
        <Timeline tl={tl} lanes={[{ id: "near", label: "near", height: 20, draw: near }, { id: "far", label: "far", height: 20, draw: far }]} format={String} />,
      );
      const [a, b] = [...container.querySelectorAll<HTMLCanvasElement>(".tl-lane")];
      expect(near).not.toHaveBeenCalled(); // nothing until the observer says
      act(() => seen.get(a)!([{ isIntersecting: true }]));
      act(() => seen.get(b)!([{ isIntersecting: false }]));
      expect(near).toHaveBeenCalledTimes(1);
      expect(far).not.toHaveBeenCalled();
      expect([b.width, b.height, b.style.height]).toEqual([1, 1, "20px"]); // its place kept, no pixels held

      act(() => tl.zoom(0.5, 250));
      expect(near).toHaveBeenCalledTimes(2);
      expect(far).not.toHaveBeenCalled();
      act(() => seen.get(b)!([{ isIntersecting: true }]));
      expect(far).toHaveBeenCalledTimes(1);
      expect(far.mock.calls[0][1]).toMatchObject({ from: tl.get().from, to: tl.get().to });
    } finally {
      delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver;
    }
  });

  it("shows a lane's colour at its label", () => {
    const tl = createTimeline(500);
    const { getByTitle } = render(<Timeline tl={tl} lanes={[{ id: "a", label: "Track 1", height: 20, swatch: "rgb(200, 40, 40)", draw: () => {} }]} format={String} />);
    expect(getByTitle("Track 1").style.boxShadow).toMatch(/inset/);
    expect(getByTitle("Track 1").style.boxShadow).toContain("rgb(200, 40, 40)");
  });
});
