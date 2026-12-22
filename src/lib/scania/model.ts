export const WASTE_TYPES = [
  "Shredded",
  "Hooton Shredded",
  "Offensive Shredded",
  "Wood",
  "Metal",
  "Plastic",
  "POPS",
] as const;

export type WasteType = (typeof WASTE_TYPES)[number];
export type MachineKind = "shovel" | "grab";

export type Settings = {
  emptyGrossT: number;
  emptyCentreT: number;
  loadedGrossRefT: number;
  loadedCentreRefT: number;
  targetGrossT: number;
  fuelCapacityL: number;
  fuelTanks: number;
  dieselKgPerL: number;
  fuelCorrectionEnabled: boolean;
  referenceFuelL: number | null;
  stableSeconds: number;
  fluctuationT: number;
  minIncreaseT: number;
  alertRemainingT: number[];
  ocrConfidenceMin: number;
  dimScreen: boolean;
  keepAwake: boolean;
  setupComplete: boolean;
};

export type Roi = {
  id: string;
  label: string;
  role: "centre" | "axle";
  x: number;
  y: number;
  w: number;
  h: number;
  enabled: boolean;
};

export type CalVersion = {
  id: string;
  at: number;
  intercept: number;
  slope: number;
  sampleCount: number;
  mae: number | null;
  confidence: number;
  note: string;
};

export type LoadEvent = {
  id: string;
  at: number;
  prevCentre: number;
  nextCentre: number;
  deltaCentre: number;
  deltaGross: number;
  machine: MachineKind | null;
  waste: WasteType | null;
  source: "camera" | "manual";
  undone: boolean;
};

export type AxleSample = {
  at: number;
  centre: number;
  values: (number | null)[];
};

export type Session = {
  id: string;
  practice: boolean;
  startedAt: number;
  endedAt: number | null;
  status: "active" | "paused" | "finished";
  machine: MachineKind | null;
  machineSource: "manual" | "unset";
  machineCorrected: boolean;
  autoStatus: "need-history" | "identifying" | "uncertain" | "shovel" | "grab" | null;
  autoConfidence: number | null;
  autoUsingPractice: boolean;
  halfwayShown: boolean;
  lastBannerKey: string | null;
  waste: WasteType | null;
  wasteChanges: { at: number; waste: WasteType }[];
  fuelStartL: number | null;
  events: LoadEvent[];
  axleSamples: AxleSample[];
  alertsArmed: string[];
  alertsFired: string[];
  baseline: number | null;
  startCentre: number | null;
  startGross: number | null;
  finalCentre: number | null;
  predictedGross: number | null;
  weighbridgeGross: number | null;
  predictionError: number | null;
  unusual: boolean;
};

export type OcrHit = {
  roiId: string;
  raw: string;
  value: number | null;
  confidence: number;
  readable: boolean;
  at: number;
};

export type ScaleStatus =
  | "idle"
  | "paused"
  | "unavailable"
  | "settling"
  | "stable"
  | "confirmed";

export type StabState = {
  buffer: { t: number; v: number }[];
  baseline: number | null;
  status: ScaleStatus;
  startCentre: number | null;
};

export const DEFAULT_SETTINGS: Settings = {
  emptyGrossT: 18.7,
  emptyCentreT: 0.4,
  loadedGrossRefT: 42,
  loadedCentreRefT: 23,
  targetGrossT: 44,
  fuelCapacityL: 450,
  fuelTanks: 1,
  dieselKgPerL: 0.84,
  fuelCorrectionEnabled: false,
  referenceFuelL: null,
  stableSeconds: 5,
  fluctuationT: 0.1,
  minIncreaseT: 0.2,
  alertRemainingT: [10, 5, 3, 2],
  ocrConfidenceMin: 50,
  dimScreen: false,
  keepAwake: true,
  setupComplete: false,
};

export function mountedRois(): Roi[] {
  return [
    { id: "centre", label: "Centre load", role: "centre", x: 0.4, y: 0.54, w: 0.22, h: 0.12, enabled: true },
    { id: "axle-a", label: "Axle position A", role: "axle", x: 0.2, y: 0.74, w: 0.18, h: 0.1, enabled: true },
    { id: "axle-b", label: "Axle position B", role: "axle", x: 0.39, y: 0.74, w: 0.18, h: 0.1, enabled: true },
    { id: "axle-sum", label: "Group total", role: "axle", x: 0.28, y: 0.84, w: 0.26, h: 0.1, enabled: true },
    { id: "axle-c", label: "Axle position C", role: "axle", x: 0.7, y: 0.73, w: 0.2, h: 0.11, enabled: true },
  ];
}

export function samplePhotoRois(): Roi[] {
  return [
    { id: "centre", label: "Centre load", role: "centre", x: 0.45, y: 0.615, w: 0.18, h: 0.09, enabled: true },
    { id: "axle-a", label: "Axle position A", role: "axle", x: 0.24, y: 0.775, w: 0.17, h: 0.08, enabled: true },
    { id: "axle-b", label: "Axle position B", role: "axle", x: 0.39, y: 0.775, w: 0.17, h: 0.08, enabled: true },
    { id: "axle-sum", label: "Group total", role: "axle", x: 0.3, y: 0.845, w: 0.24, h: 0.08, enabled: true },
    { id: "axle-c", label: "Axle position C", role: "axle", x: 0.71, y: 0.765, w: 0.17, h: 0.09, enabled: true },
  ];
}

export function machineLabel(m: MachineKind | null): string {
  if (m === "shovel") return "Loading shovel";
  if (m === "grab") return "360 grab";
  return "Not selected";
}

export function machineBanner(m: MachineKind): string {
  return m === "shovel" ? "LOADING MACHINE IDENTIFIED: LOADING SHOVEL" : "LOADING MACHINE IDENTIFIED: 360 GRAB";
}
