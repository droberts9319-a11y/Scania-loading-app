import { create } from "zustand";
import {
  alertCopy,
  armAlerts,
  axleInsights,
  buildPracticeSessions,
  buildProfiles,
  deriveDashboard,
  dueAlerts,
  emptyStab,
  estimateGross,
  halfwayMessage,
  initialCalibration,
  newSessionDraft,
  nextCalibration,
  predictMachine,
  priorFromSettings,
  priorNote,
  progressOf,
  round1,
  round2,
  stepStabiliser,
  trainingPool,
  wasteOk,
} from "@/lib/scania/engine";
import type { FuelInput } from "@/lib/scania/engine";
import {
  DEFAULT_SETTINGS,
  mountedRois,
  samplePhotoRois,
  type CalVersion,
  type MachineKind,
  type OcrHit,
  type Roi,
  type ScaleStatus,
  type Session,
  type Settings,
  type StabState,
  type WasteType,
} from "@/lib/scania/model";
import { deleteSessionRecord, loadPersisted, saveMeta, saveSession, type Meta } from "@/lib/scania/storage";

export type CameraState = "off" | "starting" | "reading" | "low" | "unavailable" | "denied" | "demo";

type LiveAxle = { id: string; label: string; value: number | null; confidence: number; readable: boolean };

type State = {
  ready: boolean;
  saveError: string | null;
  view: "live" | "camera" | "session" | "history" | "setup";
  settings: Settings;
  rois: Roi[];
  calibration: CalVersion;
  calibrationHistory: CalVersion[];
  sessions: Session[];
  activeSessionId: string | null;
  stab: StabState;
  liveCentre: number | null;
  liveConfidence: number | null;
  liveRaw: string;
  axles: LiveAxle[];
  camera: CameraState;
  ocrError: string | null;
  ocrReady: boolean;
  demoOn: boolean;
  pendingAlert: { key: string; message: string } | null;
  banner: string | null;
  historyId: string | null;
  setView: (view: State["view"]) => void;
  hydrate: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  setRois: (rois: Roi[]) => void;
  applyPreset: (preset: "mounted" | "sample") => void;
  renameRoi: (id: string, label: string) => void;
  startSession: (input: { machine: MachineKind; waste: WasteType; fuelStartL: number | null }) => void;
  setMachine: (machine: MachineKind, scope: "forward" | "session") => void;
  setWaste: (waste: WasteType) => void;
  pause: () => void;
  resume: () => void;
  undo: () => void;
  resetCounter: () => void;
  finishSession: (input: { finalCentre: number | null; weighbridge: number | null }) => void;
  addWeighbridge: (sessionId: string, finalCentre: number, weighbridge: number) => void;
  deleteSession: (id: string) => void;
  addPractice: () => void;
  clearPractice: () => void;
  restoreCalibration: (id: string) => void;
  feedCentre: (sample: { t: number; v: number; confidence: number; raw: string } | null) => void;
  feedAxles: (hits: OcrHit[]) => void;
  forceReading: (value: number, source: "manual" | "camera") => void;
  setCamera: (camera: CameraState, error?: string | null) => void;
  setOcrReady: (ready: boolean) => void;
  setDemo: (on: boolean) => void;
  dismissAlert: () => void;
  dismissBanner: () => void;
  openHistory: (id: string | null) => void;
};

let metaTimer: number | null = null;
let sessionTimer: number | null = null;

function metaOf(s: State): Meta {
  return {
    settings: s.settings,
    rois: s.rois,
    calibration: s.calibration,
    calibrationHistory: s.calibrationHistory,
    activeSessionId: s.activeSessionId,
  };
}

function queueMeta(get: () => State) {
  if (typeof window === "undefined") return;
  if (metaTimer) window.clearTimeout(metaTimer);
  metaTimer = window.setTimeout(() => {
    void saveMeta(metaOf(get())).catch(() => {
      useLoadStore.setState({ saveError: "Could not save settings on this phone." });
    });
  }, 200);
}

function queueSession(session: Session) {
  if (typeof window === "undefined") return;
  if (sessionTimer) window.clearTimeout(sessionTimer);
  sessionTimer = window.setTimeout(() => {
    void saveSession(session).catch(() => undefined);
  }, 250);
}

function active(state: Pick<State, "sessions" | "activeSessionId">): Session | null {
  if (!state.activeSessionId) return null;
  return state.sessions.find((s) => s.id === state.activeSessionId) ?? null;
}

function replaceSession(sessions: Session[], session: Session): Session[] {
  const idx = sessions.findIndex((s) => s.id === session.id);
  if (idx < 0) return [session, ...sessions];
  const next = sessions.slice();
  next[idx] = session;
  return next;
}

function fuelOf(settings: Settings, session: Session | null): FuelInput {
  return {
    enabled: settings.fuelCorrectionEnabled,
    sessionL: session?.fuelStartL ?? null,
    referenceL: settings.referenceFuelL,
    kgPerL: settings.dieselKgPerL,
  };
}

function applySample(
  state: State,
  sample: { t: number; v: number } | null,
  confidence: number | null,
  raw: string,
): Partial<State> {
  const session = active(state);
  const liveCentre = sample ? round1(sample.v) : state.liveCentre;
  const liveConfidence = confidence ?? (sample ? state.liveConfidence : null);
  if (!session || session.status !== "active") {
    return {
      liveCentre,
      liveConfidence,
      liveRaw: raw,
      stab: { ...state.stab, status: session?.status === "paused" ? "paused" : state.stab.status },
    };
  }
  const stepped = stepStabiliser(state.stab, sample, {
    stableMs: state.demoOn ? 1200 : state.settings.stableSeconds * 1000,
    fluctuation: state.settings.fluctuationT,
    minIncrease: state.settings.minIncreaseT,
  });
  let nextSession: Session = {
    ...session,
    baseline: stepped.state.baseline,
    startCentre: session.startCentre ?? stepped.state.startCentre,
  };
  if (stepped.baselineSet && stepped.state.baseline != null && nextSession.startGross == null) {
    const est = estimateGross(stepped.state.baseline, state.calibration, fuelOf(state.settings, nextSession));
    nextSession.startGross = est.gross;
    nextSession.startCentre = stepped.state.baseline;
    const remaining = state.settings.targetGrossT - est.gross;
    nextSession.alertsArmed = armAlerts(remaining, state.settings.alertRemainingT);
  }
  let pendingAlert = state.pendingAlert;
  if (stepped.event && stepped.state.baseline != null) {
    const deltaCentre = round1(stepped.event.next - stepped.event.prev);
    const deltaGross = round2(deltaCentre * state.calibration.slope);
    const event = {
      id: crypto.randomUUID(),
      at: sample?.t ?? Date.now(),
      prevCentre: stepped.event.prev,
      nextCentre: stepped.event.next,
      deltaCentre,
      deltaGross,
      machine: nextSession.machine,
      waste: nextSession.waste,
      source: "camera" as const,
      undone: false,
    };
    nextSession = { ...nextSession, events: [...nextSession.events, event] };
  }
  const refreshed = refreshDerived(state, nextSession, stepped.state.status);
  nextSession = refreshed.session;
  pendingAlert = refreshed.pendingAlert ?? pendingAlert;
  if (nextSession !== session) queueSession(nextSession);
  const partial: Partial<State> = {
    liveCentre,
    liveConfidence,
    liveRaw: raw,
    stab: stepped.state,
    sessions: replaceSession(state.sessions, nextSession),
    pendingAlert,
  };
  if (refreshed.banner) partial.banner = refreshed.banner;
  return partial;
}

function refreshDerived(
  state: Pick<State, "sessions" | "settings" | "calibration">,
  session: Session,
  status: ScaleStatus,
): { session: Session; pendingAlert: { key: string; message: string } | null; banner: string | null } {
  const pred = predictMachine(
    state.sessions.map((s) => (s.id === session.id ? session : s)),
    session,
  );
  let next: Session = {
    ...session,
    autoStatus: pred.status,
    autoConfidence: pred.confidence,
    autoUsingPractice: pred.usingPractice,
  };
  let banner: string | null = null;
  if (next.baseline != null && next.startGross != null) {
    const gross = estimateGross(next.baseline, state.calibration, fuelOf(state.settings, next)).gross;
    const progress = progressOf(gross, state.settings);
    const msg = halfwayMessage(pred, progress, next.lastBannerKey);
    if (msg) {
      banner = msg;
      next = {
        ...next,
        halfwayShown: true,
        lastBannerKey: pred.status === "shovel" || pred.status === "grab" ? `id:${pred.status}` : "none",
      };
    }
    let pendingAlert: { key: string; message: string } | null = null;
    if (status === "stable" || status === "confirmed") {
      const remaining = state.settings.targetGrossT - gross;
      if (!next.alertsArmed.length && next.baseline != null) {
        next = { ...next, alertsArmed: armAlerts(remaining, state.settings.alertRemainingT) };
      }
      const due = dueAlerts(remaining, next.alertsArmed, next.alertsFired);
      if (due.length) {
        const key = due[due.length - 1]!;
        next = { ...next, alertsFired: [...next.alertsFired, ...due] };
        pendingAlert = { key, message: alertCopy(key) };
      }
    }
    return { session: next, pendingAlert, banner };
  }
  return { session: next, pendingAlert: null, banner };
}

export const useLoadStore = create<State>((set, get) => ({
  ready: false,
  saveError: null,
  view: "live",
  settings: DEFAULT_SETTINGS,
  rois: mountedRois(),
  calibration: initialCalibration(DEFAULT_SETTINGS),
  calibrationHistory: [],
  sessions: [],
  activeSessionId: null,
  stab: emptyStab(),
  liveCentre: null,
  liveConfidence: null,
  liveRaw: "",
  axles: [],
  camera: "off",
  ocrError: null,
  ocrReady: false,
  demoOn: false,
  pendingAlert: null,
  banner: null,
  historyId: null,
  setView: (view) => set({ view }),
  hydrate: async () => {
    try {
      const { meta, sessions } = await loadPersisted();
      if (!meta) {
        set({ ready: true, sessions });
        return;
      }
      const session = sessions.find((s) => s.id === meta.activeSessionId && s.status !== "finished") ?? null;
      set({
        ready: true,
        settings: { ...DEFAULT_SETTINGS, ...meta.settings },
        rois: meta.rois?.length ? meta.rois : mountedRois(),
        calibration: meta.calibration ?? initialCalibration(meta.settings),
        calibrationHistory: meta.calibrationHistory ?? [],
        sessions,
        activeSessionId: session?.id ?? null,
        stab: {
          buffer: [],
          baseline: session?.baseline ?? null,
          status: session?.status === "paused" ? "paused" : session?.baseline != null ? "stable" : "idle",
          startCentre: session?.startCentre ?? null,
        },
      });
    } catch {
      set({ ready: true, saveError: "Saved loads could not be opened. New work will try to save again." });
    }
  },
  updateSettings: (patch) => {
    const state = get();
    const settings = { ...state.settings, ...patch };
    let calibration = state.calibration;
    if (calibration.sampleCount === 0) {
      const prior = priorFromSettings(settings);
      calibration = { ...calibration, ...prior, note: priorNote(settings) };
    }
    set({ settings, calibration });
    queueMeta(get);
  },
  setRois: (rois) => {
    set({ rois });
    queueMeta(get);
  },
  applyPreset: (preset) => {
    set({ rois: preset === "sample" ? samplePhotoRois() : mountedRois() });
    queueMeta(get);
  },
  renameRoi: (id, label) => {
    set({ rois: get().rois.map((r) => (r.id === id ? { ...r, label } : r)) });
    queueMeta(get);
  },
  startSession: ({ machine, waste, fuelStartL }) => {
    const state = get();
    if (active(state)) return;
    const session = newSessionDraft({
      id: crypto.randomUUID(),
      now: Date.now(),
      machine,
      waste,
      fuelStartL,
    });
    set({
      sessions: [session, ...state.sessions],
      activeSessionId: session.id,
      stab: emptyStab(),
      liveCentre: null,
      pendingAlert: null,
      banner: null,
      view: "live",
    });
    void saveSession(session);
    queueMeta(get);
  },
  setMachine: (machine, scope) => {
    const state = get();
    const session = active(state);
    if (!session) return;
    const events =
      scope === "session"
        ? session.events.map((e) => ({ ...e, machine }))
        : session.events;
    const next = { ...session, machine, machineSource: "manual" as const, machineCorrected: true, events };
    set({ sessions: replaceSession(state.sessions, next) });
    queueSession(next);
  },
  setWaste: (waste) => {
    const state = get();
    const session = active(state);
    if (!session || !wasteOk(waste)) return;
    const next = {
      ...session,
      waste,
      wasteChanges: [...session.wasteChanges, { at: Date.now(), waste }],
    };
    set({ sessions: replaceSession(state.sessions, next) });
    queueSession(next);
  },
  pause: () => {
    const state = get();
    const session = active(state);
    if (!session || session.status !== "active") return;
    const next = { ...session, status: "paused" as const };
    set({
      sessions: replaceSession(state.sessions, next),
      stab: { ...state.stab, buffer: [], status: "paused" },
    });
    queueSession(next);
  },
  resume: () => {
    const state = get();
    const session = active(state);
    if (!session || session.status !== "paused") return;
    const next = { ...session, status: "active" as const };
    set({
      sessions: replaceSession(state.sessions, next),
      stab: { ...state.stab, buffer: [], status: session.baseline == null ? "idle" : "settling" },
    });
    queueSession(next);
  },
  undo: () => {
    const state = get();
    const session = active(state);
    if (!session) return;
    const idx = [...session.events].reverse().findIndex((e) => !e.undone);
    if (idx < 0) return;
    const real = session.events.length - 1 - idx;
    const target = session.events[real]!;
    const events = session.events.map((e, i) => (i === real ? { ...e, undone: true } : e));
    const next = { ...session, events, baseline: target.prevCentre };
    set({
      sessions: replaceSession(state.sessions, next),
      stab: { ...state.stab, baseline: target.prevCentre, buffer: [], status: "stable" },
    });
    queueSession(next);
  },
  resetCounter: () => {
    const state = get();
    const session = active(state);
    if (!session) return;
    const next = {
      ...session,
      events: session.events.map((e) => ({ ...e, undone: true })),
      alertsFired: session.alertsFired,
    };
    set({ sessions: replaceSession(state.sessions, next) });
    queueSession(next);
  },
  finishSession: ({ finalCentre, weighbridge }) => {
    const state = get();
    const session = active(state);
    if (!session) return;
    const centre = finalCentre ?? session.baseline;
    commitFinished(state, session, centre, weighbridge);
  },
  addWeighbridge: (sessionId, finalCentre, weighbridge) => {
    const state = get();
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session) return;
    commitFinished(state, { ...session, status: "finished" }, finalCentre, weighbridge, true);
  },
  deleteSession: (id) => {
    const state = get();
    set({
      sessions: state.sessions.filter((s) => s.id !== id),
      activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
      historyId: state.historyId === id ? null : state.historyId,
    });
    void deleteSessionRecord(id);
    queueMeta(get);
  },
  addPractice: () => {
    const state = get();
    const made = buildPracticeSessions(Date.now(), state.calibration.slope);
    const without = state.sessions.filter((s) => !s.id.startsWith("practice-"));
    const sessions = [...made, ...without];
    set({ sessions });
    for (const s of made) void saveSession(s);
  },
  clearPractice: () => {
    const state = get();
    const gone = state.sessions.filter((s) => s.practice);
    set({ sessions: state.sessions.filter((s) => !s.practice) });
    for (const s of gone) void deleteSessionRecord(s.id);
  },
  restoreCalibration: (id) => {
    const state = get();
    const found = state.calibrationHistory.find((c) => c.id === id) ?? (state.calibration.id === id ? state.calibration : null);
    if (!found) return;
    const restored: CalVersion = {
      ...found,
      id: `restore-${Date.now()}`,
      at: Date.now(),
      note: `Restored. ${found.note}`,
    };
    set({
      calibration: restored,
      calibrationHistory: [state.calibration, ...state.calibrationHistory].slice(0, 12),
    });
    queueMeta(get);
  },
  feedCentre: (sample) => {
    const state = get();
    if (!sample) {
      set(applySample(state, null, null, ""));
      return;
    }
    set(applySample(state, { t: sample.t, v: sample.v }, sample.confidence, sample.raw));
  },
  feedAxles: (hits) => {
    const state = get();
    const axles = state.rois
      .filter((r) => r.role === "axle")
      .map((roi) => {
        const hit = hits.find((h) => h.roiId === roi.id);
        return {
          id: roi.id,
          label: roi.label,
          value: hit?.value ?? null,
          confidence: hit?.confidence ?? 0,
          readable: hit?.readable ?? false,
        };
      });
    const session = active(state);
    let sessions = state.sessions;
    if (session && session.status === "active" && state.stab.status === "stable" && state.stab.baseline != null) {
      const last = session.axleSamples[session.axleSamples.length - 1];
      const now = Date.now();
      if (!last || now - last.at > 8000) {
        const values = axles.map((a) => (a.readable ? a.value : null));
        if (values.some((v) => v != null)) {
          const next = {
            ...session,
            axleSamples: [...session.axleSamples, { at: now, centre: state.stab.baseline, values }].slice(-400),
          };
          sessions = replaceSession(sessions, next);
          queueSession(next);
        }
      }
    }
    set({ axles, sessions });
  },
  forceReading: (value, source) => {
    const state = get();
    const session = active(state);
    const v = round1(value);
    if (!session || session.status !== "active") {
      set({ liveCentre: v, liveConfidence: 100, liveRaw: "manual", stab: { ...state.stab, baseline: v, status: "stable" } });
      return;
    }
    const prev = state.stab.baseline;
    if (prev == null || v - prev < state.settings.minIncreaseT) {
      const est = estimateGross(v, state.calibration, fuelOf(state.settings, session));
      const next = {
        ...session,
        baseline: v,
        startCentre: session.startCentre ?? v,
        startGross: session.startGross ?? est.gross,
        alertsArmed: session.alertsArmed.length ? session.alertsArmed : armAlerts(state.settings.targetGrossT - est.gross, state.settings.alertRemainingT),
      };
      set({
        sessions: replaceSession(state.sessions, next),
        stab: { buffer: [], baseline: v, status: "stable", startCentre: next.startCentre },
        liveCentre: v,
        liveConfidence: 100,
        liveRaw: "manual",
      });
      queueSession(next);
      return;
    }
    const deltaCentre = round1(v - prev);
    const event = {
      id: crypto.randomUUID(),
      at: Date.now(),
      prevCentre: prev,
      nextCentre: v,
      deltaCentre,
      deltaGross: round2(deltaCentre * state.calibration.slope),
      machine: session.machine,
      waste: session.waste,
      source,
      undone: false,
    };
    let next: Session = { ...session, baseline: v, events: [...session.events, event] };
    const refreshed = refreshDerived(state, next, "confirmed");
    next = refreshed.session;
    set({
      sessions: replaceSession(state.sessions, next),
      stab: { buffer: [], baseline: v, status: "confirmed", startCentre: state.stab.startCentre },
      liveCentre: v,
      liveConfidence: 100,
      liveRaw: "manual",
      pendingAlert: refreshed.pendingAlert ?? state.pendingAlert,
      banner: refreshed.banner ?? state.banner,
    });
    queueSession(next);
  },
  setCamera: (camera, error) => set({ camera, ocrError: error === undefined ? get().ocrError : error }),
  setOcrReady: (ocrReady) => set({ ocrReady }),
  setDemo: (demoOn) => set({ demoOn, camera: demoOn ? "demo" : get().camera === "demo" ? "off" : get().camera }),
  dismissAlert: () => set({ pendingAlert: null }),
  dismissBanner: () => set({ banner: null }),
  openHistory: (historyId) => set({ historyId, view: historyId ? "history" : get().view }),
}));

function commitFinished(
  state: State,
  session: Session,
  finalCentre: number | null,
  weighbridge: number | null,
  keepActive = false,
) {
  const centre = finalCentre;
  const predicted = centre == null ? null : estimateGross(centre, state.calibration, fuelOf(state.settings, session)).gross;
  const error = predicted != null && weighbridge != null ? round2(predicted - weighbridge) : null;
  const finished: Session = {
    ...session,
    status: "finished",
    endedAt: Date.now(),
    finalCentre: centre,
    predictedGross: predicted == null ? null : round2(predicted),
    weighbridgeGross: weighbridge,
    predictionError: error,
    unusual: error != null && Math.abs(error) > 1.2,
    baseline: centre ?? session.baseline,
  };
  let sessions = replaceSession(state.sessions, finished);
  let calibration = state.calibration;
  let calibrationHistory = state.calibrationHistory;
  if (weighbridge != null && centre != null && !finished.practice) {
    const prior = priorFromSettings(state.settings);
    const points = sessionsToPoints(sessions, state.settings.referenceFuelL, state.settings.dieselKgPerL);
    const next = nextCalibration(calibration, points, prior, Date.now());
    if (next.id !== calibration.id) {
      calibrationHistory = [calibration, ...calibrationHistory].slice(0, 12);
      calibration = next;
    }
  }
  const setState: Partial<State> = { sessions, calibration, calibrationHistory };
  if (!keepActive) {
    setState.activeSessionId = null;
    setState.stab = emptyStab();
    setState.banner = null;
    setState.pendingAlert = null;
  }
  useLoadStore.setState(setState);
  void saveSession(finished);
  queueMeta(() => useLoadStore.getState());
}

export function selectDashboard(state: State) {
  const session = active(state);
  const pool = trainingPool(state.sessions);
  const profiles = buildProfiles(state.sessions);
  const prediction = predictMachine(state.sessions, session);
  return deriveDashboard({
    session,
    settings: state.settings,
    cal: state.calibration,
    status: session?.status === "paused" ? "paused" : state.stab.status,
    liveCentre: state.liveCentre,
    liveConfidence: state.liveConfidence,
    camera: state.camera,
    profiles,
    usingPractice: pool.usingPractice,
    prediction,
  });
}

export function selectInsights(state: State, session: Session | null) {
  const labels = state.rois.filter((r) => r.role === "axle").map((r) => r.label);
  const samples = session ? session.axleSamples : state.sessions.flatMap((s) => s.axleSamples).slice(-800);
  return axleInsights(samples, labels);
}

export function useActiveSession(): Session | null {
  return useLoadStore((s) => active(s));
}
