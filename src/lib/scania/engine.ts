import {
  machineBanner,
  type AxleSample,
  type CalVersion,
  type LoadEvent,
  type MachineKind,
  type Session,
  type Settings,
  type StabState,
  type WasteType,
  WASTE_TYPES,
} from "./model.ts";

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function t1(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return n.toFixed(1);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  if (s.length % 2) return s[m] ?? 0;
  return ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}

export function priorFromSettings(s: Settings): { intercept: number; slope: number } {
  const dc = s.loadedCentreRefT - s.emptyCentreT;
  const slope = Math.abs(dc) < 1e-6 ? 1 : (s.loadedGrossRefT - s.emptyGrossT) / dc;
  const intercept = s.emptyGrossT - slope * s.emptyCentreT;
  return { intercept, slope };
}

export function priorNote(s: Settings): string {
  return `Initial reference: ${t1(s.emptyGrossT)} t gross at centre ${t1(s.emptyCentreT)}, and ${t1(s.loadedGrossRefT)} t at centre ${t1(s.loadedCentreRefT)}.`;
}

export function initialCalibration(s: Settings): CalVersion {
  const p = priorFromSettings(s);
  return {
    id: "initial",
    at: 0,
    intercept: p.intercept,
    slope: p.slope,
    sampleCount: 0,
    mae: null,
    confidence: 0.4,
    note: priorNote(s),
  };
}

export function confidenceLabel(c: number): string {
  if (c < 0.35) return "Low";
  if (c < 0.55) return "Building";
  if (c < 0.75) return "Fair";
  return "Good";
}

export type FuelInput = {
  enabled: boolean;
  sessionL: number | null;
  referenceL: number | null;
  kgPerL: number;
};

export function estimateGross(
  centre: number,
  cal: { intercept: number; slope: number },
  fuel: FuelInput,
): { gross: number; fuelDelta: number; fuelUncertain: boolean } {
  let gross = cal.intercept + cal.slope * centre;
  let fuelDelta = 0;
  if (fuel.enabled && fuel.sessionL != null && fuel.referenceL != null) {
    fuelDelta = ((fuel.sessionL - fuel.referenceL) * fuel.kgPerL) / 1000;
    gross += fuelDelta;
  }
  const fuelUncertain = Math.abs(fuelDelta) > 0.25;
  return { gross, fuelDelta, fuelUncertain };
}

export function stepStabiliser(
  state: StabState,
  sample: { t: number; v: number } | null,
  opts: { stableMs: number; fluctuation: number; minIncrease: number },
): { state: StabState; event: { prev: number; next: number } | null; baselineSet: boolean } {
  if (!sample) {
    return {
      state: { ...state, buffer: [], status: state.baseline == null ? "idle" : "unavailable" },
      event: null,
      baselineSet: false,
    };
  }
  const v = round1(sample.v);
  if (state.baseline != null && Math.abs(v - state.baseline) > 12) {
    return { state: { ...state, status: "settling" }, event: null, baselineSet: false };
  }
  const buffer = [...state.buffer.filter((p) => sample.t - p.t <= opts.stableMs), { t: sample.t, v }];
  const span = buffer.length ? sample.t - buffer[0]!.t : 0;
  if (buffer.length < 4 || span < opts.stableMs * 0.85) {
    return { state: { ...state, buffer, status: "settling" }, event: null, baselineSet: false };
  }
  const med = median(buffer.map((p) => p.v));
  const inliers = buffer.filter((p) => Math.abs(p.v - med) <= opts.fluctuation + 1e-6);
  if (inliers.length / buffer.length < 0.7) {
    return { state: { ...state, buffer, status: "settling" }, event: null, baselineSet: false };
  }
  const stable = round1(median(inliers.map((p) => p.v)));
  if (state.baseline == null) {
    return {
      state: { ...state, buffer, baseline: stable, status: "stable", startCentre: stable },
      event: null,
      baselineSet: true,
    };
  }
  const rise = stable - state.baseline;
  if (rise + 1e-6 >= opts.minIncrease) {
    return {
      state: { ...state, buffer, baseline: stable, status: "confirmed" },
      event: { prev: state.baseline, next: stable },
      baselineSet: false,
    };
  }
  if (rise <= -opts.minIncrease) {
    return {
      state: { ...state, buffer, baseline: stable, status: "stable" },
      event: null,
      baselineSet: false,
    };
  }
  return { state: { ...state, buffer, status: "stable" }, event: null, baselineSet: false };
}

export function emptyStab(): StabState {
  return { buffer: [], baseline: null, status: "idle", startCentre: null };
}

export type CalPoint = { centre: number; gross: number; weight: number };

function ridgeFit(
  points: CalPoint[],
  prior: { intercept: number; slope: number },
): { intercept: number; slope: number } {
  const lambda = Math.max(1.2, 6 - points.length * 0.35);
  let s00 = lambda;
  let s01 = 0;
  let s11 = lambda;
  let r0 = lambda * prior.intercept;
  let r1 = lambda * prior.slope;
  for (const p of points) {
    const w = p.weight;
    s00 += w;
    s01 += w * p.centre;
    s11 += w * p.centre * p.centre;
    r0 += w * p.gross;
    r1 += w * p.centre * p.gross;
  }
  const det = s00 * s11 - s01 * s01;
  if (Math.abs(det) < 1e-8) return { ...prior };
  let intercept = (r0 * s11 - s01 * r1) / det;
  let slope = (s00 * r1 - s01 * r0) / det;
  slope = clamp(slope, 0.75, 1.35);
  intercept = clamp(intercept, 8, 30);
  return { intercept, slope };
}

export function sessionsToPoints(
  sessions: Session[],
  referenceFuelL: number | null,
  kgPerL: number,
): CalPoint[] {
  const out: CalPoint[] = [];
  for (const s of sessions) {
    if (s.practice || s.status !== "finished") continue;
    if (s.weighbridgeGross == null || s.finalCentre == null) continue;
    let gross = s.weighbridgeGross;
    let weight = 1;
    if (referenceFuelL != null && s.fuelStartL != null) {
      gross -= ((s.fuelStartL - referenceFuelL) * kgPerL) / 1000;
    } else if (s.fuelStartL == null) {
      weight = 0.65;
    }
    out.push({ centre: s.finalCentre, gross, weight });
  }
  return out;
}

function maeOf(points: CalPoint[], model: { intercept: number; slope: number }): number | null {
  const used = points.filter((p) => p.weight >= 0.5);
  if (!used.length) return null;
  const sum = used.reduce((a, p) => a + Math.abs(p.gross - (model.intercept + model.slope * p.centre)), 0);
  return sum / used.length;
}

function confidenceScore(n: number, mae: number | null): number {
  let c = 0.32 + Math.min(0.48, n * 0.07);
  if (mae != null) c -= Math.min(0.35, mae * 0.22);
  return clamp(c, 0.12, 0.93);
}

export function nextCalibration(
  prev: CalVersion,
  points: CalPoint[],
  prior: { intercept: number; slope: number },
  at: number,
): CalVersion {
  if (!points.length) return prev;
  const rough = ridgeFit(points, prior);
  const weighted = points.map((p) => {
    const pred = rough.intercept + rough.slope * p.centre;
    const err = Math.abs(pred - p.gross);
    return err > 2.5 ? { ...p, weight: p.weight * 0.25 } : p;
  });
  const fitted = ridgeFit(weighted, prior);
  const alpha = 0.4;
  const blended = {
    intercept: prev.intercept * (1 - alpha) + fitted.intercept * alpha,
    slope: prev.slope * (1 - alpha) + fitted.slope * alpha,
  };
  blended.slope = clamp(blended.slope, 0.75, 1.35);
  blended.intercept = clamp(blended.intercept, 8, 30);
  const mae = maeOf(points, blended);
  const n = points.length;
  return {
    id: `cal-${at}`,
    at,
    intercept: blended.intercept,
    slope: blended.slope,
    sampleCount: n,
    mae,
    confidence: confidenceScore(n, mae),
    note:
      mae == null
        ? `Updated from ${n} weighbridge ticket${n === 1 ? "" : "s"}.`
        : `Updated from ${n} weighbridge ticket${n === 1 ? "" : "s"}. Typical miss ${t1(mae)} t.`,
  };
}

export type Profile = {
  key: string;
  machine: MachineKind | null;
  waste: WasteType | null;
  eventCount: number;
  sessionIds: string[];
  sum: number;
  sumSq: number;
  sumInterval: number;
  intervalCount: number;
  min: number;
  max: number;
};

function emptyProfile(key: string, machine: MachineKind | null, waste: WasteType | null): Profile {
  return {
    key,
    machine,
    waste,
    eventCount: 0,
    sessionIds: [],
    sum: 0,
    sumSq: 0,
    sumInterval: 0,
    intervalCount: 0,
    min: Number.POSITIVE_INFINITY,
    max: 0,
  };
}

function addEvent(p: Profile, sessionId: string, delta: number, interval: number | null) {
  p.eventCount += 1;
  if (!p.sessionIds.includes(sessionId)) p.sessionIds.push(sessionId);
  p.sum += delta;
  p.sumSq += delta * delta;
  p.min = Math.min(p.min, delta);
  p.max = Math.max(p.max, delta);
  if (interval != null && interval > 0 && interval < 600) {
    p.sumInterval += interval;
    p.intervalCount += 1;
  }
}

export function profileMean(p: Profile | null): number | null {
  if (!p || !p.eventCount) return null;
  return p.sum / p.eventCount;
}

export function profileStdev(p: Profile | null): number | null {
  if (!p || p.eventCount < 2) return null;
  const m = p.sum / p.eventCount;
  return Math.sqrt(Math.max(0, p.sumSq / p.eventCount - m * m));
}

export function isTrainingSession(s: Session): boolean {
  return s.status === "finished" && !!s.machine && (s.machineSource === "manual" || s.machineCorrected);
}

function liveEvents(s: Session): LoadEvent[] {
  return s.events.filter((e) => !e.undone);
}

export function trainingPool(sessions: Session[]): { rows: Session[]; usingPractice: boolean } {
  const truth = sessions.filter(isTrainingSession);
  const real = truth.filter((s) => !s.practice);
  const shovel = real.filter((s) => s.machine === "shovel").length;
  const grab = real.filter((s) => s.machine === "grab").length;
  if (shovel >= 5 && grab >= 5) return { rows: real, usingPractice: false };
  const practice = truth.filter((s) => s.practice);
  return { rows: real.concat(practice), usingPractice: practice.length > 0 };
}

export function buildProfiles(sessions: Session[]): Profile[] {
  const { rows } = trainingPool(sessions);
  const map = new Map<string, Profile>();
  const ensure = (key: string, machine: MachineKind | null, waste: WasteType | null) => {
    let p = map.get(key);
    if (!p) {
      p = emptyProfile(key, machine, waste);
      map.set(key, p);
    }
    return p;
  };
  ensure("all", null, null);
  for (const s of rows) {
    const ev = liveEvents(s);
    let prevAt: number | null = null;
    for (const e of ev) {
      if (e.machine == null || e.deltaGross <= 0) {
        prevAt = e.at;
        continue;
      }
      const interval = prevAt == null ? null : (e.at - prevAt) / 1000;
      prevAt = e.at;
      addEvent(ensure("all", null, null), s.id, e.deltaGross, interval);
      addEvent(ensure(e.machine, e.machine, null), s.id, e.deltaGross, interval);
      if (e.waste) {
        addEvent(ensure(`${e.machine}|${e.waste}`, e.machine, e.waste), s.id, e.deltaGross, interval);
        addEvent(ensure(`waste|${e.waste}`, null, e.waste), s.id, e.deltaGross, interval);
      }
    }
  }
  return [...map.values()];
}

export function pickProfile(
  profiles: Profile[],
  machine: MachineKind | null,
  waste: WasteType | null,
): { profile: Profile | null; source: string; limited: boolean } {
  const combo =
    machine && waste ? profiles.find((p) => p.machine === machine && p.waste === waste) ?? null : null;
  const mach = machine ? profiles.find((p) => p.machine === machine && p.waste == null) ?? null : null;
  const all = profiles.find((p) => p.key === "all") ?? null;
  if (combo && combo.eventCount >= 8 && combo.sessionIds.length >= 2) {
    return {
      profile: combo,
      source: `${machine === "shovel" ? "Loading shovel" : "360 grab"} + ${waste}`,
      limited: combo.eventCount < 12,
    };
  }
  if (mach && mach.eventCount >= 6 && mach.sessionIds.length >= 2) {
    return {
      profile: mach,
      source: machine === "shovel" ? "Loading shovel, mixed materials" : "360 grab, mixed materials",
      limited: true,
    };
  }
  if (all && all.eventCount >= 4) {
    return { profile: all, source: "All recorded loads", limited: true };
  }
  return { profile: null, source: "No history yet", limited: true };
}

export type MachinePrediction = {
  status: "need-history" | "identifying" | "uncertain" | "shovel" | "grab";
  confidence: number;
  usingPractice: boolean;
  shovelSessions: number;
  grabSessions: number;
};

function sessionFeature(s: Session): { machine: MachineKind; mean: number; interval: number | null } | null {
  if (!s.machine) return null;
  const ev = liveEvents(s).filter((e) => e.machine === s.machine && e.deltaGross > 0);
  if (ev.length < 3) return null;
  const machines = new Set(liveEvents(s).map((e) => e.machine));
  if (machines.size > 1) return null;
  const mean = ev.reduce((a, e) => a + e.deltaGross, 0) / ev.length;
  let interval: number | null = null;
  if (ev.length >= 2) {
    let sum = 0;
    for (let i = 1; i < ev.length; i++) sum += (ev[i]!.at - ev[i - 1]!.at) / 1000;
    interval = sum / (ev.length - 1);
  }
  return { machine: s.machine, mean, interval };
}

function logLik(x: number, mean: number, std: number): number {
  const s = Math.max(std, 0.12);
  const z = (x - mean) / s;
  return -0.5 * z * z;
}

export function predictMachine(sessions: Session[], current: Session | null): MachinePrediction {
  const pool = trainingPool(sessions.filter((s) => s.id !== current?.id));
  const feats = pool.rows.map(sessionFeature).filter((x): x is NonNullable<typeof x> => !!x);
  const shovel = feats.filter((f) => f.machine === "shovel");
  const grab = feats.filter((f) => f.machine === "grab");
  const base: MachinePrediction = {
    status: "need-history",
    confidence: 0,
    usingPractice: pool.usingPractice,
    shovelSessions: shovel.length,
    grabSessions: grab.length,
  };
  if (shovel.length < 5 || grab.length < 5) return base;
  const curEv = current ? liveEvents(current).filter((e) => e.deltaGross > 0) : [];
  if (curEv.length < 3) return { ...base, status: "identifying" };
  const mean = curEv.reduce((a, e) => a + e.deltaGross, 0) / curEv.length;
  let interval: number | null = null;
  if (curEv.length >= 2) {
    let sum = 0;
    for (let i = 1; i < curEv.length; i++) sum += (curEv[i]!.at - curEv[i - 1]!.at) / 1000;
    interval = sum / (curEv.length - 1);
  }
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const std = (xs: number[], m: number) => {
    if (xs.length < 2) return 0.35;
    const v = xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1);
    return Math.sqrt(v);
  };
  const sm = avg(shovel.map((f) => f.mean));
  const gm = avg(grab.map((f) => f.mean));
  if (Math.abs(sm - gm) < 0.15) return { ...base, status: "uncertain", confidence: 50 };
  let sScore = logLik(mean, sm, std(shovel.map((f) => f.mean), sm));
  let gScore = logLik(mean, gm, std(grab.map((f) => f.mean), gm));
  const sInt = shovel.map((f) => f.interval).filter((x): x is number => x != null);
  const gInt = grab.map((f) => f.interval).filter((x): x is number => x != null);
  if (interval != null && sInt.length >= 3 && gInt.length >= 3) {
    const sim = avg(sInt);
    const gim = avg(gInt);
    sScore += 0.35 * logLik(interval, sim, std(sInt, sim));
    gScore += 0.35 * logLik(interval, gim, std(gInt, gim));
  }
  const maxLog = Math.max(sScore, gScore);
  const es = Math.exp(sScore - maxLog);
  const eg = Math.exp(gScore - maxLog);
  const pS = es / (es + eg);
  const pG = eg / (es + eg);
  const best = pS >= pG ? pS : pG;
  const confidence = Math.round(best * 100);
  if (best < 0.62) return { ...base, status: "uncertain", confidence };
  return {
    ...base,
    status: pS >= pG ? "shovel" : "grab",
    confidence,
  };
}

export function describeRemaining(
  remainingGross: number,
  mean: number | null,
  stdev: number | null,
): { text: string; overRisk: boolean } {
  if (mean == null || mean < 0.05) {
    return { text: "Not enough history yet to estimate remaining loads.", overRisk: false };
  }
  if (remainingGross <= 0) {
    return {
      text: "At or over the target. Do not take another load until a weighbridge confirms the gross weight.",
      overRisk: true,
    };
  }
  const spread = stdev != null && stdev > 0 ? clamp(stdev / mean, 0.12, 0.45) : 0.25;
  const n = remainingGross / mean;
  let low = Math.max(0, Math.floor(n * (1 - spread)));
  let high = Math.max(low, Math.ceil(n * (1 + spread)));
  if (high === 0) high = 1;
  const overRisk = mean + 0.05 >= remainingGross;
  let text: string;
  if (low <= 0 && high <= 1) text = "Approximately 1 load remaining.";
  else if (low === high) text = `Approximately ${low} load${low === 1 ? "" : "s"} remaining.`;
  else text = `Approximately ${low}–${high} loads remaining.`;
  if (overRisk) text += " The next average load could take you over the target.";
  return { text, overRisk };
}

export function progressOf(gross: number | null, settings: Settings): number {
  if (gross == null) return 0;
  const span = settings.targetGrossT - settings.emptyGrossT;
  if (span <= 0) return 0;
  return clamp((gross - settings.emptyGrossT) / span, 0, 1);
}

export function armAlerts(remaining: number, thresholds: number[]): string[] {
  const keys = [...thresholds].filter((t) => remaining > t).map((t) => String(t));
  if (remaining > 0) keys.push("over");
  return keys;
}

export function dueAlerts(remaining: number, armed: string[], fired: string[]): string[] {
  const out: string[] = [];
  for (const key of armed) {
    if (fired.includes(key)) continue;
    if (key === "over") {
      if (remaining <= 0) out.push(key);
    } else if (remaining <= Number(key)) out.push(key);
  }
  return out;
}

export function alertCopy(key: string): string {
  if (key === "over") return "AT OR OVER TARGET — stop loading and verify on a weighbridge";
  return `${key} tonnes remaining`;
}

export function litresFrom(amount: number, unit: "litres" | "percent", capacity: number): number | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  if (unit === "percent") return clamp(amount, 0, 100) * 0.01 * capacity;
  return amount;
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 6) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i]!;
    sy += ys[i]!;
  }
  const mx = sx / n;
  const my = sy / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i]! - mx;
    const b = ys[i]! - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  if (dx < 1e-8 || dy < 1e-8) return null;
  return num / Math.sqrt(dx * dy);
}

export function axleInsights(samples: AxleSample[], labels: string[]): string[] {
  if (samples.length < 6) {
    return ["Not enough settled axle readings in this view yet. They are stored, but not shown on the main screen."];
  }
  const lines: string[] = [];
  const centres = samples.map((s) => s.centre);
  const width = Math.max(...samples.map((s) => s.values.length));
  for (let i = 0; i < width; i++) {
    const pairedC: number[] = [];
    const pairedV: number[] = [];
    for (const s of samples) {
      const v = s.values[i];
      if (v == null) continue;
      pairedC.push(s.centre);
      pairedV.push(v);
    }
    const label = labels[i] ?? `Position ${i + 1}`;
    const r = pearson(pairedC, pairedV);
    if (r == null) {
      lines.push(`${label}: not enough paired readings to compare with the centre.`);
      continue;
    }
    if (r >= 0.55) lines.push(`${label} rises with the centre reading (correlation ${r.toFixed(2)}).`);
    else if (r <= 0.2) lines.push(`${label} barely follows the centre reading (correlation ${r.toFixed(2)}).`);
    else lines.push(`${label} partly follows the centre reading (correlation ${r.toFixed(2)}).`);
    let odd = 0;
    const n = pairedC.length;
    if (n >= 8) {
      const meanC = pairedC.reduce((a, b) => a + b, 0) / n;
      const meanV = pairedV.reduce((a, b) => a + b, 0) / n;
      let num = 0;
      let den = 0;
      for (let k = 0; k < n; k++) {
        num += (pairedC[k]! - meanC) * (pairedV[k]! - meanV);
        den += (pairedC[k]! - meanC) ** 2;
      }
      const b = den < 1e-8 ? 0 : num / den;
      const a = meanV - b * meanC;
      for (let k = 0; k < n; k++) {
        if (Math.abs(pairedV[k]! - (a + b * pairedC[k]!)) > 1.2) odd += 1;
      }
      if (odd >= 3) {
        lines.push(`${label} jumped without a matching centre change on ${odd} readings. Treat that channel cautiously.`);
      }
    }
  }
  lines.push("Axle positions are not named until you confirm the layout. These are not legal limit checks.");
  return lines;
}

export type Dashboard = {
  centre: number | null;
  gross: number | null;
  fuelDelta: number;
  fuelUncertain: boolean;
  remaining: number | null;
  progress: number;
  eventCount: number;
  avgEvent: number | null;
  latestEvent: number | null;
  materialAdded: number | null;
  remainingText: string;
  overRisk: boolean;
  profileSource: string;
  profileLimited: boolean;
  usingPractice: boolean;
  machineText: string;
  confidenceText: string;
  warnings: string[];
};

export function deriveDashboard(input: {
  session: Session | null;
  settings: Settings;
  cal: CalVersion;
  status: ScaleStatus;
  liveCentre: number | null;
  liveConfidence: number | null;
  camera: string;
  profiles: Profile[];
  usingPractice: boolean;
  prediction: MachinePrediction | null;
}): Dashboard {
  const { session, settings, cal, status } = input;
  const centre = session?.baseline ?? input.liveCentre;
  const fuel: FuelInput = {
    enabled: settings.fuelCorrectionEnabled,
    sessionL: session?.fuelStartL ?? null,
    referenceL: settings.referenceFuelL,
    kgPerL: settings.dieselKgPerL,
  };
  const est = centre == null ? null : estimateGross(centre, cal, fuel);
  const gross = est?.gross ?? null;
  const remaining = gross == null ? null : settings.targetGrossT - gross;
  const progress = progressOf(gross, settings);
  const events = session ? liveEvents(session) : [];
  const eventCount = events.length;
  const avgEvent = eventCount ? events.reduce((a, e) => a + e.deltaGross, 0) / eventCount : null;
  const latestEvent = eventCount ? events[eventCount - 1]!.deltaGross : null;
  const materialAdded =
    gross != null && session?.startGross != null ? gross - session.startGross : eventCount ? events.reduce((a, e) => a + e.deltaGross, 0) : null;
  const picked = pickProfile(input.profiles, session?.machine ?? null, session?.waste ?? null);
  const histMean = profileMean(picked.profile);
  const meanForLoads = histMean ?? avgEvent;
  const remainInfo =
    remaining == null
      ? { text: "Waiting for a settled reading.", overRisk: false }
      : describeRemaining(remaining, meanForLoads, profileStdev(picked.profile));
  const warnings: string[] = [];
  if (input.camera === "unavailable" || input.camera === "denied" || status === "unavailable") {
    warnings.push("Camera reading unavailable. Detection is paused.");
  } else if (input.liveConfidence != null && input.liveConfidence < settings.ocrConfidenceMin) {
    warnings.push("OCR confidence is low. This reading is not being treated as confirmed.");
  }
  if (status === "settling") warnings.push("Scales are moving. Waiting for a settled reading.");
  if (cal.confidence < 0.55) warnings.push("Calibration confidence is still low. Estimated gross is not a certified weight.");
  if (est?.fuelUncertain) warnings.push("Fuel correction is large. It will not override a weighbridge ticket.");
  if (input.usingPractice && session) warnings.push("Load-size estimates include practice history, not only your truck.");
  const pred = input.prediction;
  let machineText = machineLine(session, pred);
  let confidenceText = "—";
  if (pred && (pred.status === "shovel" || pred.status === "grab")) {
    confidenceText = `${pred.confidence}%`;
  } else if (pred?.status === "uncertain") confidenceText = "Uncertain";
  else if (pred?.status === "identifying") confidenceText = "Identifying";
  else if (pred?.status === "need-history") confidenceText = "Learning";
  if (!session) machineText = "No session";
  return {
    centre,
    gross,
    fuelDelta: est?.fuelDelta ?? 0,
    fuelUncertain: est?.fuelUncertain ?? false,
    remaining,
    progress,
    eventCount,
    avgEvent,
    latestEvent,
    materialAdded,
    remainingText: remainInfo.text,
    overRisk: remainInfo.overRisk,
    profileSource: picked.source,
    profileLimited: picked.limited || !picked.profile,
    usingPractice: input.usingPractice,
    machineText,
    confidenceText,
    warnings,
  };
}

function machineLine(session: Session | null, pred: MachinePrediction | null): string {
  if (!session) return "No session";
  const selected = session.machine === "shovel" ? "Loading shovel" : session.machine === "grab" ? "360 grab" : "Not selected";
  if (!pred || pred.status === "need-history") return `${selected} · selected`;
  if (pred.status === "identifying") return `${selected} · identifying machine`;
  if (pred.status === "uncertain") return `${selected} · machine type uncertain`;
  const guessed = pred.status === "shovel" ? "Loading shovel" : "360 grab";
  return `${selected} · auto ${guessed}`;
}

export function halfwayMessage(pred: MachinePrediction, progress: number, shownKey: string | null): string | null {
  if (progress < 0.5) return null;
  if (pred.status === "shovel" || pred.status === "grab") {
    const key = `id:${pred.status}`;
    if (shownKey === key) return null;
    return machineBanner(pred.status);
  }
  if (shownKey === "none") return null;
  return "NOT ENOUGH LOADING DATA TO IDENTIFY MACHINE.";
}

export function grossSeries(
  session: Session,
  cal: { intercept: number; slope: number },
  settings: Settings,
): { t: number; gross: number; centre: number }[] {
  const fuel: FuelInput = {
    enabled: settings.fuelCorrectionEnabled,
    sessionL: session.fuelStartL,
    referenceL: settings.referenceFuelL,
    kgPerL: settings.dieselKgPerL,
  };
  const startC = session.startCentre ?? session.baseline;
  if (startC == null) return [];
  const points = [{ t: session.startedAt, centre: startC, gross: estimateGross(startC, cal, fuel).gross }];
  let cursor = startC;
  for (const e of liveEvents(session)) {
    cursor = e.nextCentre;
    points.push({ t: e.at, centre: cursor, gross: estimateGross(cursor, cal, fuel).gross });
  }
  return points;
}

function rid(prefix: string, n: number): string {
  return `${prefix}-${n}`;
}

export function buildPracticeSessions(now: number, slope: number): Session[] {
  const specs: { machine: MachineKind; waste: WasteType; deltas: number[]; day: number }[] = [];
  const shovelWastes: WasteType[] = ["Shredded", "Metal", "Wood", "Hooton Shredded", "Plastic"];
  const grabWastes: WasteType[] = ["Shredded", "Offensive Shredded", "Wood", "POPS", "Metal"];
  shovelWastes.forEach((waste, i) => {
    const deltas = [1.7, 2.0, 1.8, 2.2, 1.6, 1.9, 2.1, 1.5, 2.0, 1.8, 1.7].map((d, k) => round1(d + ((i + k) % 3) * 0.1 - 0.1));
    specs.push({ machine: "shovel", waste, deltas, day: i + 1 });
  });
  grabWastes.forEach((waste, i) => {
    const deltas = Array.from({ length: 28 }, (_, k) => round1(0.45 + ((i + k) % 4) * 0.08));
    specs.push({ machine: "grab", waste, deltas, day: i + 8 });
  });
  return specs.map((spec, index) => {
    const startedAt = now - spec.day * 86400000;
    let centre = 0.4;
    const events: LoadEvent[] = [];
    spec.deltas.forEach((d, k) => {
      const prev = round1(centre);
      centre = round1(centre + d);
      events.push({
        id: rid(`p${index}e`, k),
        at: startedAt + (k + 1) * (spec.machine === "shovel" ? 18000 : 11000),
        prevCentre: prev,
        nextCentre: centre,
        deltaCentre: round1(centre - prev),
        deltaGross: round2(d * slope),
        machine: spec.machine,
        waste: spec.waste,
        source: "camera",
        undone: false,
      });
    });
    const intercept = 18.7 - slope * 0.4;
    const predicted = round2(intercept + slope * centre);
    const actual = round1(predicted + ((index % 5) - 2) * 0.1);
    const session: Session = {
      id: `practice-${spec.machine}-${index}`,
      practice: true,
      startedAt,
      endedAt: startedAt + events.length * 20000,
      status: "finished",
      machine: spec.machine,
      machineSource: "manual",
      machineCorrected: false,
      autoStatus: null,
      autoConfidence: null,
      autoUsingPractice: false,
      halfwayShown: true,
      lastBannerKey: null,
      waste: spec.waste,
      wasteChanges: [{ at: startedAt, waste: spec.waste }],
      fuelStartL: 220,
      events,
      axleSamples: [],
      alertsArmed: [],
      alertsFired: [],
      baseline: centre,
      startCentre: 0.4,
      startGross: round2(intercept + slope * 0.4),
      finalCentre: centre,
      predictedGross: predicted,
      weighbridgeGross: actual,
      predictionError: round2(predicted - actual),
      unusual: false,
    };
    return session;
  });
}

export function wasteOk(value: string): value is WasteType {
  return (WASTE_TYPES as readonly string[]).includes(value);
}

export function newSessionDraft(input: {
  id: string;
  now: number;
  machine: MachineKind;
  waste: WasteType;
  fuelStartL: number | null;
}): Session {
  return {
    id: input.id,
    practice: false,
    startedAt: input.now,
    endedAt: null,
    status: "active",
    machine: input.machine,
    machineSource: "manual",
    machineCorrected: false,
    autoStatus: null,
    autoConfidence: null,
    autoUsingPractice: false,
    halfwayShown: false,
    lastBannerKey: null,
    waste: input.waste,
    wasteChanges: [{ at: input.now, waste: input.waste }],
    fuelStartL: input.fuelStartL,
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

export type DemoPhase = { until: number; centre: number; noisy: boolean };

export function buildDemoPhases(kind: MachineKind): DemoPhase[] {
  const deltas =
    kind === "shovel"
      ? [1.8, 2.1, 1.6, 2.3, 1.9, 2.0, 1.7, 2.2, 1.8]
      : [0.5, 0.4, 0.6, 0.5, 0.7, 0.4, 0.5, 0.6, 0.4, 0.5, 0.6, 0.5, 0.4, 0.7, 0.5, 0.6, 0.4, 0.5, 0.6, 0.5, 0.4, 0.6];
  const phases: DemoPhase[] = [{ until: 1600, centre: 0.4, noisy: false }];
  let t = 1600;
  let centre = 0.4;
  for (const d of deltas) {
    t += 800;
    phases.push({ until: t, centre, noisy: true });
    centre = round1(centre + d);
    t += 1600;
    phases.push({ until: t, centre, noisy: false });
  }
  return phases;
}

export function demoValue(elapsed: number, phases: DemoPhase[]): { centre: number; noisy: boolean } {
  let prev = 0.4;
  for (const phase of phases) {
    if (elapsed <= phase.until) {
      if (!phase.noisy) {
        const wobble = Math.sin(elapsed / 220) > 0.65 ? 0.1 : 0;
        return { centre: round1(phase.centre + wobble), noisy: false };
      }
      const swing = Math.sin(elapsed / 80) * 0.7;
      return { centre: round1(Math.max(0, prev + swing)), noisy: true };
    }
    prev = phase.centre;
  }
  const last = phases[phases.length - 1];
  return { centre: last?.centre ?? 0.4, noisy: false };
}

export function demoAxles(centre: number): number[] {
  const load = Math.max(0, centre - 0.4);
  const a = round1(2 + load * 0.02);
  const b = round1(3.7 + load * 0.08);
  return [a, b, round1(a + b), round1(7.2 + load * 0.55)];
}
