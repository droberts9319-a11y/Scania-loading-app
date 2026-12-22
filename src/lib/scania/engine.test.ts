import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPracticeSessions,
  buildProfiles,
  emptyStab,
  initialCalibration,
  nextCalibration,
  predictMachine,
  priorFromSettings,
  sessionsToPoints,
  stepStabiliser,
} from "./engine.ts";
import { DEFAULT_SETTINGS, type Session, type Settings } from "./model.ts";

const opts = { stableMs: 5000, fluctuation: 0.1, minIncrease: 0.2 };

function feed(values: { t: number; v: number | null }[]) {
  let state = emptyStab();
  let events = 0;
  let last: { prev: number; next: number } | null = null;
  for (const sample of values) {
    const res = stepStabiliser(state, sample.v == null ? null : { t: sample.t, v: sample.v }, opts);
    state = res.state;
    if (res.event) {
      events += 1;
      last = res.event;
    }
  }
  return { state, events, last };
}

test("fluctuation within 0.1 does not count a load", () => {
  const values = [];
  for (let t = 0; t <= 10000; t += 250) values.push({ t, v: t % 2000 === 0 ? 1.1 : 1.0 });
  const { events, state } = feed(values);
  assert.equal(events, 0);
  assert.equal(state.baseline, 1);
  assert.equal(state.status, "stable");
});

test("a spike that returns is not a load", () => {
  const values = [];
  for (let t = 0; t <= 5000; t += 250) values.push({ t, v: 1 });
  for (let t = 5250; t <= 6500; t += 250) values.push({ t, v: 3 });
  for (let t = 6750; t <= 12000; t += 250) values.push({ t, v: 1 });
  const { events, state } = feed(values);
  assert.equal(events, 0);
  assert.equal(state.baseline, 1);
});

test("a settled increase counts once", () => {
  const values = [];
  for (let t = 0; t <= 5000; t += 250) values.push({ t, v: 1 });
  for (let t = 5250; t <= 6000; t += 250) values.push({ t, v: t % 500 === 0 ? 2.4 : 1.6 });
  for (let t = 6250; t <= 12000; t += 250) values.push({ t, v: 3 });
  const { events, last, state } = feed(values);
  assert.equal(events, 1);
  assert.deepEqual(last, { prev: 1, next: 3 });
  assert.equal(state.baseline, 3);
});

test("two rises before the scales settle are one event", () => {
  const values = [];
  for (let t = 0; t <= 5000; t += 250) values.push({ t, v: 1 });
  for (let t = 5250; t <= 6200; t += 250) values.push({ t, v: 2 });
  for (let t = 6450; t <= 12000; t += 250) values.push({ t, v: 4 });
  const { events, last } = feed(values);
  assert.equal(events, 1);
  assert.deepEqual(last, { prev: 1, next: 4 });
});

test("unreadable gap does not invent a weight", () => {
  const values = [];
  for (let t = 0; t <= 5000; t += 250) values.push({ t, v: 2 });
  values.push({ t: 5300, v: null });
  for (let t = 5600; t <= 7000; t += 250) values.push({ t, v: 5 });
  const { events, state } = feed(values);
  assert.equal(events, 0);
  assert.equal(state.baseline, 2);
  assert.equal(state.status, "settling");
});

test("one weighbridge ticket does not replace the reference slope", () => {
  const settings: Settings = { ...DEFAULT_SETTINGS };
  const prior = priorFromSettings(settings);
  const prev = initialCalibration(settings);
  const sessions: Session[] = [
    {
      ...blankSession(),
      status: "finished",
      finalCentre: 23,
      weighbridgeGross: 43.2,
      fuelStartL: null,
    },
  ];
  const points = sessionsToPoints(sessions, null, 0.84);
  const next = nextCalibration(prev, points, prior, 10);
  assert.ok(Math.abs(next.slope - prior.slope) < 0.08);
  assert.equal(next.sampleCount, 1);
  assert.ok(next.confidence < 0.7);
});

test("practice history can separate shovel and grab", () => {
  const sessions = buildPracticeSessions(1_700_000_000_000, 1.031);
  const profiles = buildProfiles(sessions);
  const shovel = profiles.find((p) => p.key === "shovel");
  const grab = profiles.find((p) => p.key === "grab");
  assert.ok(shovel && shovel.eventCount > 20);
  assert.ok(grab && grab.eventCount > 20);
  assert.ok((shovel?.sum ?? 0) / (shovel?.eventCount ?? 1) > (grab?.sum ?? 0) / (grab?.eventCount ?? 1));
  const live = sessions[0]!;
  const pred = predictMachine(sessions, {
    ...live,
    id: "current",
    practice: false,
    status: "active",
    events: live.events.slice(0, 4),
  });
  assert.equal(pred.status, "shovel");
  assert.ok(pred.confidence >= 62);
});

function blankSession(): Session {
  return {
    id: "s",
    practice: false,
    startedAt: 0,
    endedAt: 1,
    status: "finished",
    machine: "shovel",
    machineSource: "manual",
    machineCorrected: false,
    autoStatus: null,
    autoConfidence: null,
    autoUsingPractice: false,
    halfwayShown: false,
    lastBannerKey: null,
    waste: "Shredded",
    wasteChanges: [],
    fuelStartL: null,
    events: [],
    axleSamples: [],
    alertsArmed: [],
    alertsFired: [],
    baseline: null,
    startCentre: null,
    startGross: null,
    finalCentre: null,
    predictedGross: null,
    weighbridgeGross: null,
    predictionError: null,
    unusual: false,
  };
}
