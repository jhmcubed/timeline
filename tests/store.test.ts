import { createTimeline } from "../src/store.js";
import { niceStep } from "../src/Timeline.js";

// (moved from Debrief's tests/timeline.test.ts when the timeline became this package; a unit was a game tick there)
describe("the timeline's store", () => {
  it("keeps the playhead inside the timeline", () => {
    const tl = createTimeline(100);
    tl.seek(-5);
    expect(tl.get().t).toBe(0);
    tl.seek(500);
    expect(tl.get().t).toBe(100);
  });

  it("zooms around a point, which stays where it was on screen", () => {
    const tl = createTimeline(100);
    tl.zoom(0.5, 25);
    const { from, to } = tl.get();
    expect(to - from).toBe(50);
    // 25 was a quarter of the way across, and still is
    expect((25 - from) / (to - from)).toBeCloseTo(0.25);
  });

  it("won't zoom in past eight units, or out past the whole, or pan off either end", () => {
    const tl = createTimeline(100);
    for (let i = 0; i < 20; i++) tl.zoom(0.5);
    expect(tl.get().to - tl.get().from).toBe(8);
    tl.pan(-1000);
    expect(tl.get().from).toBe(0);
    tl.pan(1000);
    expect(tl.get().to).toBe(100);
    tl.zoom(100);
    expect([tl.get().from, tl.get().to]).toEqual([0, 100]);
  });

  it("starts where the address says, fitted to the timeline", () => {
    const tl = createTimeline(100, { t: 60, from: 90, to: 140 });
    expect(tl.get()).toMatchObject({ t: 60, from: 50, to: 100 });
  });

  it("reveals a time out of view, keeping the zoom", () => {
    const tl = createTimeline(200, { from: 0, to: 40 });
    tl.reveal(30);
    expect(tl.get().from).toBe(0);
    tl.reveal(150);
    expect(tl.get()).toMatchObject({ from: 130, to: 170 });
  });

  it("tells its subscribers, and stops when disposed", () => {
    const tl = createTimeline(100);
    const fn = vi.fn();
    tl.subscribe(fn);
    tl.seek(10);
    tl.set({ hover: 4 });
    expect(fn).toHaveBeenCalledTimes(2);
    tl.dispose();
    tl.seek(20);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("plays at its rate, turns the page as the playhead passes the view, and stops at the end", () => {
    let now = 0;
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const step = (ms: number) => {
      now += ms;
      frames.shift()?.(now);
    };
    const tl = createTimeline(100, { from: 0, to: 20, rate: 2 });
    tl.play();
    step(0);
    step(600); // two units at 2×
    expect(tl.get().t).toBeCloseTo(2);
    for (let i = 0; i < 9; i++) step(600);
    // at 20 the playhead passed the view's edge: the view moved on with it
    expect(tl.get().t).toBeCloseTo(20);
    expect(tl.get().from).toBeGreaterThan(0);
    for (let i = 0; i < 60 && tl.get().playing; i++) step(600);
    expect(tl.get()).toMatchObject({ t: 100, playing: false });
    // played again from the end, it starts over
    tl.play();
    expect(tl.get().t).toBe(0);
    tl.pause();
    vi.unstubAllGlobals();
  });
});

describe("the ruler", () => {
  it("steps by round numbers", () => {
    expect(niceStep(0.3)).toBe(1);
    expect(niceStep(3)).toBe(5);
    expect(niceStep(40)).toBe(50);
    expect(niceStep(1e9)).toBe(10000);
  });
});
