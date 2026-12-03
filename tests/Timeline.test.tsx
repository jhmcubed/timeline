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

