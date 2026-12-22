import { r as __toESM } from "../_runtime.mjs";
import { Wt as require_react, y as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { c as Settings2, d as Pause, f as History, i as Truck, l as Plus, m as ClipboardList, n as Weight, o as SlidersHorizontal, p as Gauge, r as Undo2, s as ShieldAlert, t as X, u as Play } from "../_libs/lucide-react.mjs";
import { t as create } from "../_libs/zustand.mjs";
// node_modules/.nitro/vite/services/ssr/assets/routes-Dk8XEig8.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var WASTE_TYPES = [
	"Shredded",
	"Hooton Shredded",
	"Offensive Shredded",
	"Wood",
	"Metal",
	"Plastic",
	"POPS"
];
var DEFAULT_SETTINGS = {
	emptyGrossT: 18.7,
	emptyCentreT: .4,
	loadedGrossRefT: 42,
	loadedCentreRefT: 23,
	targetGrossT: 44,
	fuelCapacityL: 450,
	fuelTanks: 1,
	dieselKgPerL: .84,
	fuelCorrectionEnabled: false,
	referenceFuelL: null,
	stableSeconds: 5,
	fluctuationT: .1,
	minIncreaseT: .2,
	alertRemainingT: [
		10,
		5,
		3,
		2
	],
	ocrConfidenceMin: 50,
	dimScreen: false,
	keepAwake: true,
	setupComplete: false
};
function mountedRois() {
	return [
		{
			id: "centre",
			label: "Centre load",
			role: "centre",
			x: .4,
			y: .54,
			w: .22,
			h: .12,
			enabled: true
		},
		{
			id: "axle-a",
			label: "Axle position A",
			role: "axle",
			x: .2,
			y: .74,
			w: .18,
			h: .1,
			enabled: true
		},
		{
			id: "axle-b",
			label: "Axle position B",
			role: "axle",
			x: .39,
			y: .74,
			w: .18,
			h: .1,
			enabled: true
		},
		{
			id: "axle-sum",
			label: "Group total",
			role: "axle",
			x: .28,
			y: .84,
			w: .26,
			h: .1,
			enabled: true
		},
		{
			id: "axle-c",
			label: "Axle position C",
			role: "axle",
			x: .7,
			y: .73,
			w: .2,
			h: .11,
			enabled: true
		}
	];
}
function samplePhotoRois() {
	return [
		{
			id: "centre",
			label: "Centre load",
			role: "centre",
			x: .45,
			y: .615,
			w: .18,
			h: .09,
			enabled: true
		},
		{
			id: "axle-a",
			label: "Axle position A",
			role: "axle",
			x: .24,
			y: .775,
			w: .17,
			h: .08,
			enabled: true
		},
		{
			id: "axle-b",
			label: "Axle position B",
			role: "axle",
			x: .39,
			y: .775,
			w: .17,
			h: .08,
			enabled: true
		},
		{
			id: "axle-sum",
			label: "Group total",
			role: "axle",
			x: .3,
			y: .845,
			w: .24,
			h: .08,
			enabled: true
		},
		{
			id: "axle-c",
			label: "Axle position C",
			role: "axle",
			x: .71,
			y: .765,
			w: .17,
			h: .09,
			enabled: true
		}
	];
}
function machineLabel(m) {
	if (m === "shovel") return "Loading shovel";
	if (m === "grab") return "360 grab";
	return "Not selected";
}
function machineBanner(m) {
	return m === "shovel" ? "LOADING MACHINE IDENTIFIED: LOADING SHOVEL" : "LOADING MACHINE IDENTIFIED: 360 GRAB";
}
function clamp(n, lo, hi) {
	return Math.min(hi, Math.max(lo, n));
}
function round1(n) {
	return Math.round(n * 10) / 10;
}
function round2(n) {
	return Math.round(n * 100) / 100;
}
function t1(n) {
	if (n == null || Number.isNaN(n)) return "—";
	return n.toFixed(1);
}
function median(xs) {
	const s = [...xs].sort((a, b) => a - b);
	const m = Math.floor(s.length / 2);
	if (s.length % 2) return s[m] ?? 0;
	return ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2;
}
function priorFromSettings(s) {
	const dc = s.loadedCentreRefT - s.emptyCentreT;
	const slope = Math.abs(dc) < 1e-6 ? 1 : (s.loadedGrossRefT - s.emptyGrossT) / dc;
	return {
		intercept: s.emptyGrossT - slope * s.emptyCentreT,
		slope
	};
}
function priorNote(s) {
	return `Initial reference: ${t1(s.emptyGrossT)} t gross at centre ${t1(s.emptyCentreT)}, and ${t1(s.loadedGrossRefT)} t at centre ${t1(s.loadedCentreRefT)}.`;
}
function initialCalibration(s) {
	const p = priorFromSettings(s);
	return {
		id: "initial",
		at: 0,
		intercept: p.intercept,
		slope: p.slope,
		sampleCount: 0,
		mae: null,
		confidence: .4,
		note: priorNote(s)
	};
}
function estimateGross(centre, cal, fuel) {
	let gross = cal.intercept + cal.slope * centre;
	let fuelDelta = 0;
	if (fuel.enabled && fuel.sessionL != null && fuel.referenceL != null) {
		fuelDelta = (fuel.sessionL - fuel.referenceL) * fuel.kgPerL / 1e3;
		gross += fuelDelta;
	}
	return {
		gross,
		fuelDelta,
		fuelUncertain: Math.abs(fuelDelta) > .25
	};
}
function stepStabiliser(state, sample, opts) {
	if (!sample) return {
		state: {
			...state,
			buffer: [],
			status: state.baseline == null ? "idle" : "unavailable"
		},
		event: null,
		baselineSet: false
	};
	const v = round1(sample.v);
	if (state.baseline != null && Math.abs(v - state.baseline) > 12) return {
		state: {
			...state,
			status: "settling"
		},
		event: null,
		baselineSet: false
	};
	const buffer = [...state.buffer.filter((p) => sample.t - p.t <= opts.stableMs), {
		t: sample.t,
		v
	}];
	const span = buffer.length ? sample.t - buffer[0].t : 0;
	if (buffer.length < 4 || span < opts.stableMs * .85) return {
		state: {
			...state,
			buffer,
			status: "settling"
		},
		event: null,
		baselineSet: false
	};
	const med = median(buffer.map((p) => p.v));
	const inliers = buffer.filter((p) => Math.abs(p.v - med) <= opts.fluctuation + 1e-6);
	if (inliers.length / buffer.length < .7) return {
		state: {
			...state,
			buffer,
			status: "settling"
		},
		event: null,
		baselineSet: false
	};
	const stable = round1(median(inliers.map((p) => p.v)));
	if (state.baseline == null) return {
		state: {
			...state,
			buffer,
			baseline: stable,
			status: "stable",
			startCentre: stable
		},
		event: null,
		baselineSet: true
	};
	const rise = stable - state.baseline;
	if (rise + 1e-6 >= opts.minIncrease) return {
		state: {
			...state,
			buffer,
			baseline: stable,
			status: "confirmed"
		},
		event: {
			prev: state.baseline,
			next: stable
		},
		baselineSet: false
	};
	if (rise <= -opts.minIncrease) return {
		state: {
			...state,
			buffer,
			baseline: stable,
			status: "stable"
		},
		event: null,
		baselineSet: false
	};
	return {
		state: {
			...state,
			buffer,
			status: "stable"
		},
		event: null,
		baselineSet: false
	};
}
function emptyStab() {
	return {
		buffer: [],
		baseline: null,
		status: "idle",
		startCentre: null
	};
}
function ridgeFit(points, prior) {
	const lambda = Math.max(1.2, 6 - points.length * .35);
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
	slope = clamp(slope, .75, 1.35);
	intercept = clamp(intercept, 8, 30);
	return {
		intercept,
		slope
	};
}
function maeOf(points, model) {
	const used = points.filter((p) => p.weight >= .5);
	if (!used.length) return null;
	return used.reduce((a, p) => a + Math.abs(p.gross - (model.intercept + model.slope * p.centre)), 0) / used.length;
}
function confidenceScore(n, mae) {
	let c = .32 + Math.min(.48, n * .07);
	if (mae != null) c -= Math.min(.35, mae * .22);
	return clamp(c, .12, .93);
}
function nextCalibration(prev, points, prior, at) {
	if (!points.length) return prev;
	const rough = ridgeFit(points, prior);
	const fitted = ridgeFit(points.map((p) => {
		const pred = rough.intercept + rough.slope * p.centre;
		return Math.abs(pred - p.gross) > 2.5 ? {
			...p,
			weight: p.weight * .25
		} : p;
	}), prior);
	const alpha = .4;
	const blended = {
		intercept: prev.intercept * .6 + fitted.intercept * alpha,
		slope: prev.slope * .6 + fitted.slope * alpha
	};
	blended.slope = clamp(blended.slope, .75, 1.35);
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
		note: mae == null ? `Updated from ${n} weighbridge ticket${n === 1 ? "" : "s"}.` : `Updated from ${n} weighbridge ticket${n === 1 ? "" : "s"}. Typical miss ${t1(mae)} t.`
	};
}
function isTrainingSession(s) {
	return s.status === "finished" && !!s.machine && (s.machineSource === "manual" || s.machineCorrected);
}
function liveEvents$1(s) {
	return s.events.filter((e) => !e.undone);
}
function trainingPool(sessions) {
	const truth = sessions.filter(isTrainingSession);
	const real = truth.filter((s) => !s.practice);
	const shovel = real.filter((s) => s.machine === "shovel").length;
	const grab = real.filter((s) => s.machine === "grab").length;
	if (shovel >= 5 && grab >= 5) return {
		rows: real,
		usingPractice: false
	};
	const practice = truth.filter((s) => s.practice);
	return {
		rows: real.concat(practice),
		usingPractice: practice.length > 0
	};
}
function sessionFeature(s) {
	if (!s.machine) return null;
	const ev = liveEvents$1(s).filter((e) => e.machine === s.machine && e.deltaGross > 0);
	if (ev.length < 3) return null;
	if (new Set(liveEvents$1(s).map((e) => e.machine)).size > 1) return null;
	const mean = ev.reduce((a, e) => a + e.deltaGross, 0) / ev.length;
	let interval = null;
	if (ev.length >= 2) {
		let sum = 0;
		for (let i = 1; i < ev.length; i++) sum += (ev[i].at - ev[i - 1].at) / 1e3;
		interval = sum / (ev.length - 1);
	}
	return {
		machine: s.machine,
		mean,
		interval
	};
}
function logLik(x, mean, std) {
	const s = Math.max(std, .12);
	const z = (x - mean) / s;
	return -.5 * z * z;
}
function predictMachine(sessions, current) {
	const pool = trainingPool(sessions.filter((s) => s.id !== current?.id));
	const feats = pool.rows.map(sessionFeature).filter((x) => !!x);
	const shovel = feats.filter((f) => f.machine === "shovel");
	const grab = feats.filter((f) => f.machine === "grab");
	const base = {
		status: "need-history",
		confidence: 0,
		usingPractice: pool.usingPractice,
		shovelSessions: shovel.length,
		grabSessions: grab.length
	};
	if (shovel.length < 5 || grab.length < 5) return base;
	const curEv = current ? liveEvents$1(current).filter((e) => e.deltaGross > 0) : [];
	if (curEv.length < 3) return {
		...base,
		status: "identifying"
	};
	const mean = curEv.reduce((a, e) => a + e.deltaGross, 0) / curEv.length;
	let interval = null;
	if (curEv.length >= 2) {
		let sum = 0;
		for (let i = 1; i < curEv.length; i++) sum += (curEv[i].at - curEv[i - 1].at) / 1e3;
		interval = sum / (curEv.length - 1);
	}
	const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
	const std = (xs, m) => {
		if (xs.length < 2) return .35;
		const v = xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1);
		return Math.sqrt(v);
	};
	const sm = avg(shovel.map((f) => f.mean));
	const gm = avg(grab.map((f) => f.mean));
	if (Math.abs(sm - gm) < .15) return {
		...base,
		status: "uncertain",
		confidence: 50
	};
	let sScore = logLik(mean, sm, std(shovel.map((f) => f.mean), sm));
	let gScore = logLik(mean, gm, std(grab.map((f) => f.mean), gm));
	const sInt = shovel.map((f) => f.interval).filter((x) => x != null);
	const gInt = grab.map((f) => f.interval).filter((x) => x != null);
	if (interval != null && sInt.length >= 3 && gInt.length >= 3) {
		const sim = avg(sInt);
		const gim = avg(gInt);
		sScore += .35 * logLik(interval, sim, std(sInt, sim));
		gScore += .35 * logLik(interval, gim, std(gInt, gim));
	}
	const maxLog = Math.max(sScore, gScore);
	const es = Math.exp(sScore - maxLog);
	const eg = Math.exp(gScore - maxLog);
	const pS = es / (es + eg);
	const pG = eg / (es + eg);
	const best = pS >= pG ? pS : pG;
	const confidence = Math.round(best * 100);
	if (best < .62) return {
		...base,
		status: "uncertain",
		confidence
	};
	return {
		...base,
		status: pS >= pG ? "shovel" : "grab",
		confidence
	};
}
function progressOf(gross, settings) {
	if (gross == null) return 0;
	const span = settings.targetGrossT - settings.emptyGrossT;
	if (span <= 0) return 0;
	return clamp((gross - settings.emptyGrossT) / span, 0, 1);
}
function armAlerts(remaining, thresholds) {
	const keys = [...thresholds].filter((t) => remaining > t).map((t) => String(t));
	if (remaining > 0) keys.push("over");
	return keys;
}
function dueAlerts(remaining, armed, fired) {
	const out = [];
	for (const key of armed) {
		if (fired.includes(key)) continue;
		if (key === "over") {
			if (remaining <= 0) out.push(key);
		} else if (remaining <= Number(key)) out.push(key);
	}
	return out;
}
function alertCopy(key) {
	if (key === "over") return "AT OR OVER TARGET — stop loading and verify on a weighbridge";
	return `${key} tonnes remaining`;
}
function halfwayMessage(pred, progress, shownKey) {
	if (progress < .5) return null;
	if (pred.status === "shovel" || pred.status === "grab") {
		if (shownKey === `id:${pred.status}`) return null;
		return machineBanner(pred.status);
	}
	if (shownKey === "none") return null;
	return "NOT ENOUGH LOADING DATA TO IDENTIFY MACHINE.";
}
function rid(prefix, n) {
	return `${prefix}-${n}`;
}
function buildPracticeSessions(now, slope) {
	const specs = [];
	const shovelWastes = [
		"Shredded",
		"Metal",
		"Wood",
		"Hooton Shredded",
		"Plastic"
	];
	const grabWastes = [
		"Shredded",
		"Offensive Shredded",
		"Wood",
		"POPS",
		"Metal"
	];
	shovelWastes.forEach((waste, i) => {
		const deltas = [
			1.7,
			2,
			1.8,
			2.2,
			1.6,
			1.9,
			2.1,
			1.5,
			2,
			1.8,
			1.7
		].map((d, k) => round1(d + (i + k) % 3 * .1 - .1));
		specs.push({
			machine: "shovel",
			waste,
			deltas,
			day: i + 1
		});
	});
	grabWastes.forEach((waste, i) => {
		const deltas = Array.from({ length: 28 }, (_, k) => round1(.45 + (i + k) % 4 * .08));
		specs.push({
			machine: "grab",
			waste,
			deltas,
			day: i + 8
		});
	});
	return specs.map((spec, index) => {
		const startedAt = now - spec.day * 864e5;
		let centre = .4;
		const events = [];
		spec.deltas.forEach((d, k) => {
			const prev = round1(centre);
			centre = round1(centre + d);
			events.push({
				id: rid(`p${index}e`, k),
				at: startedAt + (k + 1) * (spec.machine === "shovel" ? 18e3 : 11e3),
				prevCentre: prev,
				nextCentre: centre,
				deltaCentre: round1(centre - prev),
				deltaGross: round2(d * slope),
				machine: spec.machine,
				waste: spec.waste,
				source: "camera",
				undone: false
			});
		});
		const intercept = 18.7 - slope * .4;
		const predicted = round2(intercept + slope * centre);
		const actual = round1(predicted + (index % 5 - 2) * .1);
		return {
			id: `practice-${spec.machine}-${index}`,
			practice: true,
			startedAt,
			endedAt: startedAt + events.length * 2e4,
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
			wasteChanges: [{
				at: startedAt,
				waste: spec.waste
			}],
			fuelStartL: 220,
			events,
			axleSamples: [],
			alertsArmed: [],
			alertsFired: [],
			baseline: centre,
			startCentre: .4,
			startGross: round2(intercept + slope * .4),
			finalCentre: centre,
			predictedGross: predicted,
			weighbridgeGross: actual,
			predictionError: round2(predicted - actual),
			unusual: false
		};
	});
}
function wasteOk(value) {
	return WASTE_TYPES.includes(value);
}
function newSessionDraft(input) {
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
		wasteChanges: [{
			at: input.now,
			waste: input.waste
		}],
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
		unusual: false
	};
}
var DB_NAME = "scania-load-assist";
var DB_VERSION = 1;
function openDb() {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, DB_VERSION);
		req.onupgradeneeded = () => {
			const db = req.result;
			if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
			if (!db.objectStoreNames.contains("sessions")) db.createObjectStore("sessions", { keyPath: "id" });
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}
function reqToPromise(req) {
	return new Promise((resolve, reject) => {
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}
async function loadPersisted() {
	const db = await openDb();
	const meta = await reqToPromise(db.transaction("kv").objectStore("kv").get("meta"));
	const sessions = await reqToPromise(db.transaction("sessions").objectStore("sessions").getAll());
	db.close();
	return {
		meta: meta ?? null,
		sessions: sessions ?? []
	};
}
async function saveMeta(meta) {
	const db = await openDb();
	await reqToPromise(db.transaction("kv", "readwrite").objectStore("kv").put(meta, "meta"));
	db.close();
}
async function saveSession(session) {
	const db = await openDb();
	await reqToPromise(db.transaction("sessions", "readwrite").objectStore("sessions").put(session));
	db.close();
}
async function deleteSessionRecord(id) {
	const db = await openDb();
	await reqToPromise(db.transaction("sessions", "readwrite").objectStore("sessions").delete(id));
	db.close();
}
var metaTimer = null;
var sessionTimer = null;
function metaOf(s) {
	return {
		settings: s.settings,
		rois: s.rois,
		calibration: s.calibration,
		calibrationHistory: s.calibrationHistory,
		activeSessionId: s.activeSessionId
	};
}
function queueMeta(get) {
	if (typeof window === "undefined") return;
	if (metaTimer) window.clearTimeout(metaTimer);
	metaTimer = window.setTimeout(() => {
		saveMeta(metaOf(get())).catch(() => {
			useLoadStore.setState({ saveError: "Could not save settings on this phone." });
		});
	}, 200);
}
function queueSession(session) {
	if (typeof window === "undefined") return;
	if (sessionTimer) window.clearTimeout(sessionTimer);
	sessionTimer = window.setTimeout(() => {
		saveSession(session).catch(() => void 0);
	}, 250);
}
function active(state) {
	if (!state.activeSessionId) return null;
	return state.sessions.find((s) => s.id === state.activeSessionId) ?? null;
}
function replaceSession(sessions, session) {
	const idx = sessions.findIndex((s) => s.id === session.id);
	if (idx < 0) return [session, ...sessions];
	const next = sessions.slice();
	next[idx] = session;
	return next;
}
function fuelOf(settings, session) {
	return {
		enabled: settings.fuelCorrectionEnabled,
		sessionL: session?.fuelStartL ?? null,
		referenceL: settings.referenceFuelL,
		kgPerL: settings.dieselKgPerL
	};
}
function applySample(state, sample, confidence, raw) {
	const session = active(state);
	const liveCentre = sample ? round1(sample.v) : state.liveCentre;
	const liveConfidence = confidence ?? (sample ? state.liveConfidence : null);
	if (!session || session.status !== "active") return {
		liveCentre,
		liveConfidence,
		liveRaw: raw,
		stab: {
			...state.stab,
			status: session?.status === "paused" ? "paused" : state.stab.status
		}
	};
	const stepped = stepStabiliser(state.stab, sample, {
		stableMs: state.demoOn ? 1200 : state.settings.stableSeconds * 1e3,
		fluctuation: state.settings.fluctuationT,
		minIncrease: state.settings.minIncreaseT
	});
	let nextSession = {
		...session,
		baseline: stepped.state.baseline,
		startCentre: session.startCentre ?? stepped.state.startCentre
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
			source: "camera",
			undone: false
		};
		nextSession = {
			...nextSession,
			events: [...nextSession.events, event]
		};
	}
	const refreshed = refreshDerived(state, nextSession, stepped.state.status);
	nextSession = refreshed.session;
	pendingAlert = refreshed.pendingAlert ?? pendingAlert;
	if (nextSession !== session) queueSession(nextSession);
	const partial = {
		liveCentre,
		liveConfidence,
		liveRaw: raw,
		stab: stepped.state,
		sessions: replaceSession(state.sessions, nextSession),
		pendingAlert
	};
	if (refreshed.banner) partial.banner = refreshed.banner;
	return partial;
}
function refreshDerived(state, session, status) {
	const pred = predictMachine(state.sessions.map((s) => s.id === session.id ? session : s), session);
	let next = {
		...session,
		autoStatus: pred.status,
		autoConfidence: pred.confidence,
		autoUsingPractice: pred.usingPractice
	};
	let banner = null;
	if (next.baseline != null && next.startGross != null) {
		const gross = estimateGross(next.baseline, state.calibration, fuelOf(state.settings, next)).gross;
		const msg = halfwayMessage(pred, progressOf(gross, state.settings), next.lastBannerKey);
		if (msg) {
			banner = msg;
			next = {
				...next,
				halfwayShown: true,
				lastBannerKey: pred.status === "shovel" || pred.status === "grab" ? `id:${pred.status}` : "none"
			};
		}
		let pendingAlert = null;
		if (status === "stable" || status === "confirmed") {
			const remaining = state.settings.targetGrossT - gross;
			if (!next.alertsArmed.length && next.baseline != null) next = {
				...next,
				alertsArmed: armAlerts(remaining, state.settings.alertRemainingT)
			};
			const due = dueAlerts(remaining, next.alertsArmed, next.alertsFired);
			if (due.length) {
				const key = due[due.length - 1];
				next = {
					...next,
					alertsFired: [...next.alertsFired, ...due]
				};
				pendingAlert = {
					key,
					message: alertCopy(key)
				};
			}
		}
		return {
			session: next,
			pendingAlert,
			banner
		};
	}
	return {
		session: next,
		pendingAlert: null,
		banner
	};
}
var useLoadStore = create((set, get) => ({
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
				set({
					ready: true,
					sessions
				});
				return;
			}
			const session = sessions.find((s) => s.id === meta.activeSessionId && s.status !== "finished") ?? null;
			set({
				ready: true,
				settings: {
					...DEFAULT_SETTINGS,
					...meta.settings
				},
				rois: meta.rois?.length ? meta.rois : mountedRois(),
				calibration: meta.calibration ?? initialCalibration(meta.settings),
				calibrationHistory: meta.calibrationHistory ?? [],
				sessions,
				activeSessionId: session?.id ?? null,
				stab: {
					buffer: [],
					baseline: session?.baseline ?? null,
					status: session?.status === "paused" ? "paused" : session?.baseline != null ? "stable" : "idle",
					startCentre: session?.startCentre ?? null
				}
			});
		} catch {
			set({
				ready: true,
				saveError: "Saved loads could not be opened. New work will try to save again."
			});
		}
	},
	updateSettings: (patch) => {
		const state = get();
		const settings = {
			...state.settings,
			...patch
		};
		let calibration = state.calibration;
		if (calibration.sampleCount === 0) {
			const prior = priorFromSettings(settings);
			calibration = {
				...calibration,
				...prior,
				note: priorNote(settings)
			};
		}
		set({
			settings,
			calibration
		});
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
		set({ rois: get().rois.map((r) => r.id === id ? {
			...r,
			label
		} : r) });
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
			fuelStartL
		});
		set({
			sessions: [session, ...state.sessions],
			activeSessionId: session.id,
			stab: emptyStab(),
			liveCentre: null,
			pendingAlert: null,
			banner: null,
			view: "live"
		});
		saveSession(session);
		queueMeta(get);
	},
	setMachine: (machine, scope) => {
		const state = get();
		const session = active(state);
		if (!session) return;
		const events = scope === "session" ? session.events.map((e) => ({
			...e,
			machine
		})) : session.events;
		const next = {
			...session,
			machine,
			machineSource: "manual",
			machineCorrected: true,
			events
		};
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
			wasteChanges: [...session.wasteChanges, {
				at: Date.now(),
				waste
			}]
		};
		set({ sessions: replaceSession(state.sessions, next) });
		queueSession(next);
	},
	pause: () => {
		const state = get();
		const session = active(state);
		if (!session || session.status !== "active") return;
		const next = {
			...session,
			status: "paused"
		};
		set({
			sessions: replaceSession(state.sessions, next),
			stab: {
				...state.stab,
				buffer: [],
				status: "paused"
			}
		});
		queueSession(next);
	},
	resume: () => {
		const state = get();
		const session = active(state);
		if (!session || session.status !== "paused") return;
		const next = {
			...session,
			status: "active"
		};
		set({
			sessions: replaceSession(state.sessions, next),
			stab: {
				...state.stab,
				buffer: [],
				status: session.baseline == null ? "idle" : "settling"
			}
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
		const target = session.events[real];
		const events = session.events.map((e, i) => i === real ? {
			...e,
			undone: true
		} : e);
		const next = {
			...session,
			events,
			baseline: target.prevCentre
		};
		set({
			sessions: replaceSession(state.sessions, next),
			stab: {
				...state.stab,
				baseline: target.prevCentre,
				buffer: [],
				status: "stable"
			}
		});
		queueSession(next);
	},
	resetCounter: () => {
		const state = get();
		const session = active(state);
		if (!session) return;
		const next = {
			...session,
			events: session.events.map((e) => ({
				...e,
				undone: true
			})),
			alertsFired: session.alertsFired
		};
		set({ sessions: replaceSession(state.sessions, next) });
		queueSession(next);
	},
	finishSession: ({ finalCentre, weighbridge }) => {
		const state = get();
		const session = active(state);
		if (!session) return;
		commitFinished(state, session, finalCentre ?? session.baseline, weighbridge);
	},
	addWeighbridge: (sessionId, finalCentre, weighbridge) => {
		const state = get();
		const session = state.sessions.find((s) => s.id === sessionId);
		if (!session) return;
		commitFinished(state, {
			...session,
			status: "finished"
		}, finalCentre, weighbridge, true);
	},
	deleteSession: (id) => {
		const state = get();
		set({
			sessions: state.sessions.filter((s) => s.id !== id),
			activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
			historyId: state.historyId === id ? null : state.historyId
		});
		deleteSessionRecord(id);
		queueMeta(get);
	},
	addPractice: () => {
		const state = get();
		const made = buildPracticeSessions(Date.now(), state.calibration.slope);
		const without = state.sessions.filter((s) => !s.id.startsWith("practice-"));
		set({ sessions: [...made, ...without] });
		for (const s of made) saveSession(s);
	},
	clearPractice: () => {
		const state = get();
		const gone = state.sessions.filter((s) => s.practice);
		set({ sessions: state.sessions.filter((s) => !s.practice) });
		for (const s of gone) deleteSessionRecord(s.id);
	},
	restoreCalibration: (id) => {
		const state = get();
		const found = state.calibrationHistory.find((c) => c.id === id) ?? (state.calibration.id === id ? state.calibration : null);
		if (!found) return;
		set({
			calibration: {
				...found,
				id: `restore-${Date.now()}`,
				at: Date.now(),
				note: `Restored. ${found.note}`
			},
			calibrationHistory: [state.calibration, ...state.calibrationHistory].slice(0, 12)
		});
		queueMeta(get);
	},
	feedCentre: (sample) => {
		const state = get();
		if (!sample) {
			set(applySample(state, null, null, ""));
			return;
		}
		set(applySample(state, {
			t: sample.t,
			v: sample.v
		}, sample.confidence, sample.raw));
	},
	feedAxles: (hits) => {
		const state = get();
		const axles = state.rois.filter((r) => r.role === "axle").map((roi) => {
			const hit = hits.find((h) => h.roiId === roi.id);
			return {
				id: roi.id,
				label: roi.label,
				value: hit?.value ?? null,
				confidence: hit?.confidence ?? 0,
				readable: hit?.readable ?? false
			};
		});
		const session = active(state);
		let sessions = state.sessions;
		if (session && session.status === "active" && state.stab.status === "stable" && state.stab.baseline != null) {
			const last = session.axleSamples[session.axleSamples.length - 1];
			const now = Date.now();
			if (!last || now - last.at > 8e3) {
				const values = axles.map((a) => a.readable ? a.value : null);
				if (values.some((v) => v != null)) {
					const next = {
						...session,
						axleSamples: [...session.axleSamples, {
							at: now,
							centre: state.stab.baseline,
							values
						}].slice(-400)
					};
					sessions = replaceSession(sessions, next);
					queueSession(next);
				}
			}
		}
		set({
			axles,
			sessions
		});
	},
	forceReading: (value, source) => {
		const state = get();
		const session = active(state);
		const v = round1(value);
		if (!session || session.status !== "active") {
			set({
				liveCentre: v,
				liveConfidence: 100,
				liveRaw: "manual",
				stab: {
					...state.stab,
					baseline: v,
					status: "stable"
				}
			});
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
				alertsArmed: session.alertsArmed.length ? session.alertsArmed : armAlerts(state.settings.targetGrossT - est.gross, state.settings.alertRemainingT)
			};
			set({
				sessions: replaceSession(state.sessions, next),
				stab: {
					buffer: [],
					baseline: v,
					status: "stable",
					startCentre: next.startCentre
				},
				liveCentre: v,
				liveConfidence: 100,
				liveRaw: "manual"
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
			undone: false
		};
		let next = {
			...session,
			baseline: v,
			events: [...session.events, event]
		};
		const refreshed = refreshDerived(state, next, "confirmed");
		next = refreshed.session;
		set({
			sessions: replaceSession(state.sessions, next),
			stab: {
				buffer: [],
				baseline: v,
				status: "confirmed",
				startCentre: state.stab.startCentre
			},
			liveCentre: v,
			liveConfidence: 100,
			liveRaw: "manual",
			pendingAlert: refreshed.pendingAlert ?? state.pendingAlert,
			banner: refreshed.banner ?? state.banner
		});
		queueSession(next);
	},
	setCamera: (camera, error) => set({
		camera,
		ocrError: error === void 0 ? get().ocrError : error
	}),
	setOcrReady: (ocrReady) => set({ ocrReady }),
	setDemo: (demoOn) => set({
		demoOn,
		camera: demoOn ? "demo" : get().camera === "demo" ? "off" : get().camera
	}),
	dismissAlert: () => set({ pendingAlert: null }),
	dismissBanner: () => set({ banner: null }),
	openHistory: (historyId) => set({
		historyId,
		view: historyId ? "history" : get().view
	})
}));
function commitFinished(state, session, finalCentre, weighbridge, keepActive = false) {
	const centre = finalCentre;
	const predicted = centre == null ? null : estimateGross(centre, state.calibration, fuelOf(state.settings, session)).gross;
	const error = predicted != null && weighbridge != null ? round2(predicted - weighbridge) : null;
	const finished = {
		...session,
		status: "finished",
		endedAt: Date.now(),
		finalCentre: centre,
		predictedGross: predicted == null ? null : round2(predicted),
		weighbridgeGross: weighbridge,
		predictionError: error,
		unusual: error != null && Math.abs(error) > 1.2,
		baseline: centre ?? session.baseline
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
	const setState = {
		sessions,
		calibration,
		calibrationHistory
	};
	if (!keepActive) {
		setState.activeSessionId = null;
		setState.stab = emptyStab();
		setState.banner = null;
		setState.pendingAlert = null;
	}
	useLoadStore.setState(setState);
	saveSession(finished);
	queueMeta(() => useLoadStore.getState());
}
var liveEvents = (session) => session.events.filter((event) => !event.undone);
var fmt = (n) => n == null || !Number.isFinite(n) ? "—" : n.toFixed(1);
var time = (n) => new Date(n).toLocaleString([], {
	day: "2-digit",
	month: "short",
	hour: "2-digit",
	minute: "2-digit"
});
function AppShell() {
	const state = useLoadStore();
	const [machine, setMachine] = (0, import_react.useState)("shovel");
	const [waste, setWaste] = (0, import_react.useState)("Shredded");
	const [manual, setManual] = (0, import_react.useState)("");
	const [fuel, setFuel] = (0, import_react.useState)("");
	const [ticket, setTicket] = (0, import_react.useState)("");
	const [finishCentre, setFinishCentre] = (0, import_react.useState)("");
	const [showFinish, setShowFinish] = (0, import_react.useState)(false);
	const [tab, setTab] = (0, import_react.useState)("live");
	(0, import_react.useEffect)(() => {
		state.hydrate();
	}, []);
	const session = (0, import_react.useMemo)(() => state.sessions.find((s) => s.id === state.activeSessionId) ?? null, [state.sessions, state.activeSessionId]);
	const events = session ? liveEvents(session) : [];
	const centre = session?.baseline ?? state.liveCentre;
	const gross = (centre == null ? null : estimateGross(centre, state.calibration, {
		enabled: state.settings.fuelCorrectionEnabled,
		sessionL: session?.fuelStartL ?? null,
		referenceL: state.settings.referenceFuelL,
		kgPerL: state.settings.dieselKgPerL
	}))?.gross ?? null;
	const progress = progressOf(gross, state.settings);
	const remaining = gross == null ? null : state.settings.targetGrossT - gross;
	const start = () => state.startSession({
		machine,
		waste,
		fuelStartL: fuel.trim() ? Number(fuel) : null
	});
	const submitReading = () => {
		const value = Number(manual);
		if (manual.trim() && Number.isFinite(value) && value >= 0 && value <= 100) {
			state.forceReading(value, "manual");
			setManual("");
		}
	};
	const finish = () => {
		state.finishSession({
			finalCentre: finishCentre.trim() ? Number(finishCentre) : centre,
			weighbridge: ticket.trim() ? Number(ticket) : null
		});
		setShowFinish(false);
		setTicket("");
		setFinishCentre("");
	};
	if (!state.ready) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "min-h-screen grid place-items-center bg-[#07110d] text-emerald-100",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-center",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gauge, {
					className: "mx-auto mb-3 animate-pulse",
					size: 34
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-semibold tracking-widest",
					children: "SCANIA LOAD ASSIST"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-2 text-sm text-emerald-300/60",
					children: "Opening your cab dashboard…"
				})
			]
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "min-h-screen bg-[#07110d] text-[#e7f6ec] pb-24",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
				className: "sticky top-0 z-20 border-b border-emerald-900/70 bg-[#07110d]/95 backdrop-blur",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto flex max-w-3xl items-center justify-between px-4 py-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "grid h-10 w-10 place-items-center rounded-xl bg-[#3dde7a] text-[#07110d]",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Truck, { size: 23 })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "font-display text-xl font-bold tracking-wide",
							children: ["SCANIA ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[#3dde7a]",
								children: "LOAD ASSIST"
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
							className: "text-[10px] tracking-[.22em] text-emerald-300/55",
							children: "CAB WEIGHT COMPANION"
						})] })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-full border border-emerald-800 px-3 py-1 text-xs text-emerald-300",
						children: session ? session.status === "paused" ? "PAUSED" : "SESSION LIVE" : "READY"
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mx-auto max-w-3xl px-4 pt-5",
				children: [
					state.saveError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-4 flex gap-2 rounded-xl border border-amber-700/50 bg-amber-950/30 p-3 text-sm text-amber-200",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShieldAlert, { size: 18 }), state.saveError]
					}),
					state.banner && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-4 flex items-center justify-between rounded-xl border border-emerald-700 bg-emerald-950/50 p-3 text-sm text-emerald-200",
						children: [state.banner, /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							onClick: state.dismissBanner,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, { size: 17 })
						})]
					}),
					tab === "live" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: !session ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						className: "rounded-2xl border border-emerald-900 bg-[#101a15] p-4 shadow-xl shadow-black/20",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-300",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plus, { size: 17 }), " START A LOADING SESSION"]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "mb-2 block text-xs uppercase tracking-wider text-emerald-200/60",
								children: "Which machine is loading you?"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-5 grid grid-cols-2 gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									onClick: () => setMachine("shovel"),
									className: `rounded-xl border p-3 text-left ${machine === "shovel" ? "border-[#3dde7a] bg-emerald-900/40" : "border-emerald-900 bg-[#17241d]"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-lg",
											children: "🚜"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "Loading shovel" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "mt-1 block text-xs text-emerald-200/50",
											children: "Front-end loader"
										})
									]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									onClick: () => setMachine("grab"),
									className: `rounded-xl border p-3 text-left ${machine === "grab" ? "border-[#3dde7a] bg-emerald-900/40" : "border-emerald-900 bg-[#17241d]"}`,
									children: [
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-lg",
											children: "🏗️"
										}),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: "360 grab" }),
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "mt-1 block text-xs text-emerald-200/50",
											children: "Material handler"
										})
									]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "mb-2 block text-xs uppercase tracking-wider text-emerald-200/60",
								children: "Waste type"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
								value: waste,
								onChange: (e) => setWaste(e.target.value),
								className: "mb-4 w-full rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 text-base",
								children: WASTE_TYPES.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { children: w }, w))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								className: "mb-2 block text-xs uppercase tracking-wider text-emerald-200/60",
								children: "Fuel at start (litres, optional)"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								inputMode: "decimal",
								value: fuel,
								onChange: (e) => setFuel(e.target.value),
								placeholder: "e.g. 280",
								className: "mb-4 w-full rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 outline-none focus:border-emerald-400"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: start,
								className: "flex w-full items-center justify-center gap-2 rounded-xl bg-[#3dde7a] py-4 font-bold text-[#07110d] active:scale-[.99]",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, {
									size: 19,
									fill: "currentColor"
								}), " START LOADING"]
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mb-4 flex flex-wrap items-center justify-between gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-xs uppercase tracking-widest text-emerald-300/60",
									children: "Current load"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
									className: "font-display text-2xl font-bold",
									children: machineLabel(session.machine)
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-sm text-emerald-200/60",
									children: [
										session.waste ?? "Waste not selected",
										" · Started ",
										time(session.startedAt)
									]
								})
							] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: `rounded-full px-3 py-1 text-xs font-semibold ${session.status === "paused" ? "bg-amber-900/60 text-amber-200" : "bg-emerald-900/60 text-emerald-200"}`,
								children: session.status.toUpperCase()
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: "rounded-2xl border border-emerald-800 bg-gradient-to-br from-[#172a20] to-[#101a15] p-5",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs font-semibold tracking-widest text-emerald-300/70",
										children: "ESTIMATED GROSS"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Weight, {
										className: "text-emerald-400",
										size: 20
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-2 flex items-end gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "num text-7xl font-bold text-white",
										children: fmt(gross)
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "mb-2 text-lg text-emerald-300",
										children: "tonnes"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-5 grid grid-cols-2 gap-3",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-xl bg-black/20 p-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "text-[10px] uppercase tracking-wider text-emerald-200/50",
											children: "Centre reading"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "num mt-1 text-3xl font-semibold",
											children: [
												fmt(centre),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", {
													className: "text-sm",
													children: "t"
												})
											]
										})]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "rounded-xl bg-black/20 p-3",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: "text-[10px] uppercase tracking-wider text-emerald-200/50",
											children: [
												"To target (",
												state.settings.targetGrossT,
												"t)"
											]
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
											className: `num mt-1 text-3xl font-semibold ${remaining != null && remaining < 0 ? "text-red-300" : "text-[#3dde7a]"}`,
											children: [
												remaining == null ? "—" : fmt(remaining),
												" ",
												/* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", {
													className: "text-sm",
													children: "t"
												})
											]
										})]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mt-5",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "mb-2 flex justify-between text-xs text-emerald-200/60",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "LOAD PROGRESS" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [Math.round(progress * 100), "%"] })]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "h-3 overflow-hidden rounded-full bg-black/40",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
											className: "h-full rounded-full bg-[#3dde7a] transition-all",
											style: { width: `${Math.max(0, Math.min(100, progress * 100))}%` }
										})
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-3 text-xs text-emerald-200/55",
									children: "Estimate only — always verify final weight against your weighbridge ticket."
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: "mt-4 rounded-2xl border border-emerald-900 bg-[#101a15] p-4",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "mb-3 flex items-center justify-between",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
										className: "font-semibold",
										children: "Manual scale reading"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-xs text-emerald-300/50",
										children: "Use the centre display"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex gap-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										inputMode: "decimal",
										value: manual,
										onChange: (e) => setManual(e.target.value),
										onKeyDown: (e) => e.key === "Enter" && submitReading(),
										placeholder: "Enter centre tonnes",
										className: "min-w-0 flex-1 rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 text-lg outline-none focus:border-emerald-400"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										onClick: submitReading,
										className: "rounded-xl bg-[#3dde7a] px-5 font-bold text-[#07110d]",
										children: "ADD"
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "mt-2 text-xs text-emerald-200/45",
									children: "Enter a reading after each load to track the increase. Camera/OCR can be configured separately."
								})
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mt-4 grid grid-cols-2 gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: () => session.status === "paused" ? state.resume() : state.pause(),
								className: "flex items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-[#17241d] py-3 font-semibold",
								children: [
									session.status === "paused" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Play, { size: 17 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pause, { size: 17 }),
									" ",
									session.status === "paused" ? "RESUME" : "PAUSE"
								]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								onClick: state.undo,
								className: "flex items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-[#17241d] py-3 font-semibold",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Undo2, { size: 17 }), " UNDO LOAD"]
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							onClick: () => {
								setFinishCentre(centre == null ? "" : String(centre));
								setShowFinish(true);
							},
							className: "mt-2 w-full rounded-xl border border-amber-700/70 bg-amber-950/30 py-3 font-semibold text-amber-200",
							children: "FINISH SESSION"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
							className: "mt-4 rounded-2xl border border-emerald-900 bg-[#101a15] p-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mb-3 flex items-center justify-between",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
									className: "font-semibold",
									children: "Loads recorded"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "rounded-full bg-emerald-900/60 px-2 py-1 text-xs text-emerald-200",
									children: events.length
								})]
							}), events.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "space-y-2",
								children: events.slice().reverse().slice(0, 6).map((e, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "flex items-center justify-between rounded-lg bg-[#17241d] px-3 py-2",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "text-sm text-emerald-100/70",
										children: [
											"Load ",
											events.length - i,
											" · ",
											time(e.at)
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", {
										className: "text-[#3dde7a]",
										children: [
											"+",
											fmt(e.deltaGross),
											" t"
										]
									})]
								}, e.id))
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-sm text-emerald-200/45",
								children: "No increases recorded yet. Add a centre reading above."
							})]
						})
					] }) }),
					tab === "history" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-4 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(History, { className: "text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "font-display text-2xl font-bold",
							children: "LOAD HISTORY"
						})]
					}), state.sessions.filter((s) => s.status === "finished").length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "space-y-3",
						children: state.sessions.filter((s) => s.status === "finished").map((s) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
							className: "rounded-xl border border-emerald-900 bg-[#101a15] p-4",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex justify-between gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", { children: s.waste ?? "Unknown waste" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "text-xs text-emerald-200/50",
									children: [
										time(s.startedAt),
										" · ",
										machineLabel(s.machine)
									]
								})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", {
									className: "font-display text-2xl text-[#3dde7a]",
									children: [fmt(s.predictedGross), "t"]
								})]
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-3 flex justify-between text-xs text-emerald-200/60",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [liveEvents(s).length, " loads recorded"] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
									"Ticket: ",
									fmt(s.weighbridgeGross),
									"t"
								] })]
							})]
						}, s.id))
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "rounded-xl border border-dashed border-emerald-900 p-8 text-center text-emerald-200/50",
						children: "No completed sessions yet."
					})] }),
					tab === "settings" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-4 flex items-center gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SlidersHorizontal, { className: "text-emerald-400" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
							className: "font-display text-2xl font-bold",
							children: "SETTINGS"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-3 rounded-2xl border border-emerald-900 bg-[#101a15] p-4",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-sm",
								children: ["Target gross weight (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.1",
									value: state.settings.targetGrossT,
									onChange: (e) => state.updateSettings({ targetGrossT: Number(e.target.value) || 0 }),
									className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-sm",
								children: ["Empty vehicle gross (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.1",
									value: state.settings.emptyGrossT,
									onChange: (e) => state.updateSettings({ emptyGrossT: Number(e.target.value) || 0 }),
									className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-sm",
								children: ["Empty centre reading (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.1",
									value: state.settings.emptyCentreT,
									onChange: (e) => state.updateSettings({ emptyCentreT: Number(e.target.value) || 0 }),
									className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-sm",
								children: ["Loaded reference gross (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.1",
									value: state.settings.loadedGrossRefT,
									onChange: (e) => state.updateSettings({ loadedGrossRefT: Number(e.target.value) || 0 }),
									className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
								className: "block text-sm",
								children: ["Loaded reference centre (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "number",
									step: "0.1",
									value: state.settings.loadedCentreRefT,
									onChange: (e) => state.updateSettings({ loadedCentreRefT: Number(e.target.value) || 0 }),
									className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "rounded-lg bg-amber-950/30 p-3 text-xs text-amber-200/80",
								children: "These reference values affect the estimated gross calculation. Calibrate against real weighbridge tickets; this app is an aid, not a certified weighing system."
							})
						]
					})] })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
				className: "safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-emerald-900 bg-[#0b1510]/95 backdrop-blur",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mx-auto grid max-w-3xl grid-cols-3 px-3 py-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							onClick: () => setTab("live"),
							className: `flex flex-col items-center gap-1 py-1 text-xs ${tab === "live" ? "text-[#3dde7a]" : "text-emerald-200/45"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gauge, { size: 21 }), "Live load"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							onClick: () => setTab("history"),
							className: `flex flex-col items-center gap-1 py-1 text-xs ${tab === "history" ? "text-[#3dde7a]" : "text-emerald-200/45"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClipboardList, { size: 21 }), "History"]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							onClick: () => setTab("settings"),
							className: `flex flex-col items-center gap-1 py-1 text-xs ${tab === "settings" ? "text-[#3dde7a]" : "text-emerald-200/45"}`,
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Settings2, { size: 21 }), "Settings"]
						})
					]
				})
			}),
			showFinish && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "fixed inset-0 z-50 grid place-items-end bg-black/70 p-3 sm:place-items-center",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md rounded-2xl border border-emerald-800 bg-[#101a15] p-5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "mb-4 flex items-center justify-between",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								className: "font-display text-2xl font-bold",
								children: "FINISH SESSION"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								onClick: () => setShowFinish(false),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(X, {})
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "mb-3 block text-sm",
							children: ["Final centre reading (tonnes)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								inputMode: "decimal",
								value: finishCentre,
								onChange: (e) => setFinishCentre(e.target.value),
								className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							className: "mb-4 block text-sm",
							children: ["Weighbridge gross (tonnes, optional)", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								inputMode: "decimal",
								value: ticket,
								onChange: (e) => setTicket(e.target.value),
								placeholder: "Enter ticket weight",
								className: "mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							onClick: finish,
							className: "w-full rounded-xl bg-[#3dde7a] py-3 font-bold text-[#07110d]",
							children: "SAVE COMPLETED LOAD"
						})
					]
				})
			})
		]
	});
}
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppShell, {});
}
export { Home as component };
