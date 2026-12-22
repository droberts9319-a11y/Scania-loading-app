import { useEffect, useMemo, useState } from "react";
import {
  ClipboardList, Gauge, History, Pause, Play, Plus, Settings2,
  ShieldAlert, SlidersHorizontal, Truck, Undo2, Weight, X,
} from "lucide-react";
import { useLoadStore } from "@/store/load-store";
import { WASTE_TYPES, machineLabel, type MachineKind, type WasteType } from "@/lib/scania/model";
import { estimateGross, progressOf } from "@/lib/scania/engine";
import type { Session } from "@/lib/scania/model";

const liveEvents = (session: Session) => session.events.filter(event => !event.undone);

const fmt = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? "—" : n.toFixed(1);
const time = (n: number) => new Date(n).toLocaleString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export function AppShell() {
  const state = useLoadStore();
  const [machine, setMachine] = useState<MachineKind>("shovel");
  const [waste, setWaste] = useState<WasteType>("Shredded");
  const [manual, setManual] = useState("");
  const [fuel, setFuel] = useState("");
  const [ticket, setTicket] = useState("");
  const [finishCentre, setFinishCentre] = useState("");
  const [showFinish, setShowFinish] = useState(false);
  const [tab, setTab] = useState<"live" | "history" | "settings">("live");

  useEffect(() => { void state.hydrate(); }, []);

  const session = useMemo(() => state.sessions.find(s => s.id === state.activeSessionId) ?? null, [state.sessions, state.activeSessionId]);
  const events = session ? liveEvents(session) : [];
  const centre = session?.baseline ?? state.liveCentre;
  const estimate = centre == null ? null : estimateGross(centre, state.calibration, {
    enabled: state.settings.fuelCorrectionEnabled,
    sessionL: session?.fuelStartL ?? null,
    referenceL: state.settings.referenceFuelL,
    kgPerL: state.settings.dieselKgPerL,
  });
  const gross = estimate?.gross ?? null;
  const progress = progressOf(gross, state.settings);
  const remaining = gross == null ? null : state.settings.targetGrossT - gross;

  const start = () => state.startSession({ machine, waste, fuelStartL: fuel.trim() ? Number(fuel) : null });
  const submitReading = () => {
    const value = Number(manual);
    if (manual.trim() && Number.isFinite(value) && value >= 0 && value <= 100) {
      state.forceReading(value, "manual"); setManual("");
    }
  };
  const finish = () => {
    state.finishSession({ finalCentre: finishCentre.trim() ? Number(finishCentre) : centre, weighbridge: ticket.trim() ? Number(ticket) : null });
    setShowFinish(false); setTicket(""); setFinishCentre("");
  };

  if (!state.ready) return <main className="min-h-screen grid place-items-center bg-[#07110d] text-emerald-100"><div className="text-center"><Gauge className="mx-auto mb-3 animate-pulse" size={34}/><p className="font-semibold tracking-widest">SCANIA LOAD ASSIST</p><p className="mt-2 text-sm text-emerald-300/60">Opening your cab dashboard…</p></div></main>;

  return <main className="min-h-screen bg-[#07110d] text-[#e7f6ec] pb-24">
    <header className="sticky top-0 z-20 border-b border-emerald-900/70 bg-[#07110d]/95 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#3dde7a] text-[#07110d]"><Truck size={23}/></div><div><div className="font-display text-xl font-bold tracking-wide">SCANIA <span className="text-[#3dde7a]">LOAD ASSIST</span></div><div className="text-[10px] tracking-[.22em] text-emerald-300/55">CAB WEIGHT COMPANION</div></div></div>
        <div className="rounded-full border border-emerald-800 px-3 py-1 text-xs text-emerald-300">{session ? (session.status === "paused" ? "PAUSED" : "SESSION LIVE") : "READY"}</div>
      </div>
    </header>

    <div className="mx-auto max-w-3xl px-4 pt-5">
      {state.saveError && <div className="mb-4 flex gap-2 rounded-xl border border-amber-700/50 bg-amber-950/30 p-3 text-sm text-amber-200"><ShieldAlert size={18}/>{state.saveError}</div>}
      {state.banner && <div className="mb-4 flex items-center justify-between rounded-xl border border-emerald-700 bg-emerald-950/50 p-3 text-sm text-emerald-200">{state.banner}<button onClick={state.dismissBanner}><X size={17}/></button></div>}

      {tab === "live" && <>
        {!session ? <section className="rounded-2xl border border-emerald-900 bg-[#101a15] p-4 shadow-xl shadow-black/20">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-300"><Plus size={17}/> START A LOADING SESSION</div>
          <label className="mb-2 block text-xs uppercase tracking-wider text-emerald-200/60">Which machine is loading you?</label>
          <div className="mb-5 grid grid-cols-2 gap-2">
            <button onClick={() => setMachine("shovel")} className={`rounded-xl border p-3 text-left ${machine === "shovel" ? "border-[#3dde7a] bg-emerald-900/40" : "border-emerald-900 bg-[#17241d]"}`}><span className="block text-lg">🚜</span><b>Loading shovel</b><span className="mt-1 block text-xs text-emerald-200/50">Front-end loader</span></button>
            <button onClick={() => setMachine("grab")} className={`rounded-xl border p-3 text-left ${machine === "grab" ? "border-[#3dde7a] bg-emerald-900/40" : "border-emerald-900 bg-[#17241d]"}`}><span className="block text-lg">🏗️</span><b>360 grab</b><span className="mt-1 block text-xs text-emerald-200/50">Material handler</span></button>
          </div>
          <label className="mb-2 block text-xs uppercase tracking-wider text-emerald-200/60">Waste type</label>
          <select value={waste} onChange={e => setWaste(e.target.value as WasteType)} className="mb-4 w-full rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 text-base">{WASTE_TYPES.map(w => <option key={w}>{w}</option>)}</select>
          <label className="mb-2 block text-xs uppercase tracking-wider text-emerald-200/60">Fuel at start (litres, optional)</label>
          <input inputMode="decimal" value={fuel} onChange={e => setFuel(e.target.value)} placeholder="e.g. 280" className="mb-4 w-full rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 outline-none focus:border-emerald-400"/>
          <button onClick={start} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3dde7a] py-4 font-bold text-[#07110d] active:scale-[.99]"><Play size={19} fill="currentColor"/> START LOADING</button>
        </section> : <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs uppercase tracking-widest text-emerald-300/60">Current load</p><h1 className="font-display text-2xl font-bold">{machineLabel(session.machine)}</h1><p className="text-sm text-emerald-200/60">{session.waste ?? "Waste not selected"} · Started {time(session.startedAt)}</p></div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${session.status === "paused" ? "bg-amber-900/60 text-amber-200" : "bg-emerald-900/60 text-emerald-200"}`}>{session.status.toUpperCase()}</span></div>
          <section className="rounded-2xl border border-emerald-800 bg-gradient-to-br from-[#172a20] to-[#101a15] p-5">
            <div className="flex items-center justify-between"><span className="text-xs font-semibold tracking-widest text-emerald-300/70">ESTIMATED GROSS</span><Weight className="text-emerald-400" size={20}/></div>
            <div className="mt-2 flex items-end gap-2"><span className="num text-7xl font-bold text-white">{fmt(gross)}</span><span className="mb-2 text-lg text-emerald-300">tonnes</span></div>
            <div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-emerald-200/50">Centre reading</div><div className="num mt-1 text-3xl font-semibold">{fmt(centre)} <small className="text-sm">t</small></div></div><div className="rounded-xl bg-black/20 p-3"><div className="text-[10px] uppercase tracking-wider text-emerald-200/50">To target ({state.settings.targetGrossT}t)</div><div className={`num mt-1 text-3xl font-semibold ${remaining != null && remaining < 0 ? "text-red-300" : "text-[#3dde7a]"}`}>{remaining == null ? "—" : fmt(remaining)} <small className="text-sm">t</small></div></div></div>
            <div className="mt-5"><div className="mb-2 flex justify-between text-xs text-emerald-200/60"><span>LOAD PROGRESS</span><span>{Math.round(progress * 100)}%</span></div><div className="h-3 overflow-hidden rounded-full bg-black/40"><div className="h-full rounded-full bg-[#3dde7a] transition-all" style={{ width: `${Math.max(0, Math.min(100, progress * 100))}%` }}/></div></div>
            <p className="mt-3 text-xs text-emerald-200/55">Estimate only — always verify final weight against your weighbridge ticket.</p>
          </section>
          <section className="mt-4 rounded-2xl border border-emerald-900 bg-[#101a15] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Manual scale reading</h2><span className="text-xs text-emerald-300/50">Use the centre display</span></div><div className="flex gap-2"><input inputMode="decimal" value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => e.key === "Enter" && submitReading()} placeholder="Enter centre tonnes" className="min-w-0 flex-1 rounded-xl border border-emerald-900 bg-[#17241d] px-3 py-3 text-lg outline-none focus:border-emerald-400"/><button onClick={submitReading} className="rounded-xl bg-[#3dde7a] px-5 font-bold text-[#07110d]">ADD</button></div><p className="mt-2 text-xs text-emerald-200/45">Enter a reading after each load to track the increase. Camera/OCR can be configured separately.</p></section>
          <div className="mt-4 grid grid-cols-2 gap-2"><button onClick={() => session.status === "paused" ? state.resume() : state.pause()} className="flex items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-[#17241d] py-3 font-semibold">{session.status === "paused" ? <Play size={17}/> : <Pause size={17}/>} {session.status === "paused" ? "RESUME" : "PAUSE"}</button><button onClick={state.undo} className="flex items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-[#17241d] py-3 font-semibold"><Undo2 size={17}/> UNDO LOAD</button></div>
          <button onClick={() => { setFinishCentre(centre == null ? "" : String(centre)); setShowFinish(true); }} className="mt-2 w-full rounded-xl border border-amber-700/70 bg-amber-950/30 py-3 font-semibold text-amber-200">FINISH SESSION</button>
          <section className="mt-4 rounded-2xl border border-emerald-900 bg-[#101a15] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Loads recorded</h2><span className="rounded-full bg-emerald-900/60 px-2 py-1 text-xs text-emerald-200">{events.length}</span></div>{events.length ? <div className="space-y-2">{events.slice().reverse().slice(0,6).map((e,i) => <div key={e.id} className="flex items-center justify-between rounded-lg bg-[#17241d] px-3 py-2"><span className="text-sm text-emerald-100/70">Load {events.length-i} · {time(e.at)}</span><b className="text-[#3dde7a]">+{fmt(e.deltaGross)} t</b></div>)}</div> : <p className="text-sm text-emerald-200/45">No increases recorded yet. Add a centre reading above.</p>}</section>
        </>}
      </>}

      {tab === "history" && <section><div className="mb-4 flex items-center gap-2"><History className="text-emerald-400"/><h1 className="font-display text-2xl font-bold">LOAD HISTORY</h1></div>{state.sessions.filter(s => s.status === "finished").length ? <div className="space-y-3">{state.sessions.filter(s => s.status === "finished").map(s => <article key={s.id} className="rounded-xl border border-emerald-900 bg-[#101a15] p-4"><div className="flex justify-between gap-2"><div><b>{s.waste ?? "Unknown waste"}</b><p className="text-xs text-emerald-200/50">{time(s.startedAt)} · {machineLabel(s.machine)}</p></div><b className="font-display text-2xl text-[#3dde7a]">{fmt(s.predictedGross)}t</b></div><div className="mt-3 flex justify-between text-xs text-emerald-200/60"><span>{liveEvents(s).length} loads recorded</span><span>Ticket: {fmt(s.weighbridgeGross)}t</span></div></article>)}</div> : <div className="rounded-xl border border-dashed border-emerald-900 p-8 text-center text-emerald-200/50">No completed sessions yet.</div>}</section>}

      {tab === "settings" && <section><div className="mb-4 flex items-center gap-2"><SlidersHorizontal className="text-emerald-400"/><h1 className="font-display text-2xl font-bold">SETTINGS</h1></div><div className="space-y-3 rounded-2xl border border-emerald-900 bg-[#101a15] p-4"><label className="block text-sm">Target gross weight (tonnes)<input type="number" step="0.1" value={state.settings.targetGrossT} onChange={e => state.updateSettings({targetGrossT: Number(e.target.value) || 0})} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><label className="block text-sm">Empty vehicle gross (tonnes)<input type="number" step="0.1" value={state.settings.emptyGrossT} onChange={e => state.updateSettings({emptyGrossT: Number(e.target.value) || 0})} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><label className="block text-sm">Empty centre reading (tonnes)<input type="number" step="0.1" value={state.settings.emptyCentreT} onChange={e => state.updateSettings({emptyCentreT: Number(e.target.value) || 0})} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><label className="block text-sm">Loaded reference gross (tonnes)<input type="number" step="0.1" value={state.settings.loadedGrossRefT} onChange={e => state.updateSettings({loadedGrossRefT: Number(e.target.value) || 0})} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><label className="block text-sm">Loaded reference centre (tonnes)<input type="number" step="0.1" value={state.settings.loadedCentreRefT} onChange={e => state.updateSettings({loadedCentreRefT: Number(e.target.value) || 0})} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><p className="rounded-lg bg-amber-950/30 p-3 text-xs text-amber-200/80">These reference values affect the estimated gross calculation. Calibrate against real weighbridge tickets; this app is an aid, not a certified weighing system.</p></div></section>}
    </div>

    <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-30 border-t border-emerald-900 bg-[#0b1510]/95 backdrop-blur"><div className="mx-auto grid max-w-3xl grid-cols-3 px-3 py-2"><button onClick={() => setTab("live")} className={`flex flex-col items-center gap-1 py-1 text-xs ${tab === "live" ? "text-[#3dde7a]" : "text-emerald-200/45"}`}><Gauge size={21}/>Live load</button><button onClick={() => setTab("history")} className={`flex flex-col items-center gap-1 py-1 text-xs ${tab === "history" ? "text-[#3dde7a]" : "text-emerald-200/45"}`}><ClipboardList size={21}/>History</button><button onClick={() => setTab("settings")} className={`flex flex-col items-center gap-1 py-1 text-xs ${tab === "settings" ? "text-[#3dde7a]" : "text-emerald-200/45"}`}><Settings2 size={21}/>Settings</button></div></nav>

    {showFinish && <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-3 sm:place-items-center"><div className="w-full max-w-md rounded-2xl border border-emerald-800 bg-[#101a15] p-5"><div className="mb-4 flex items-center justify-between"><h2 className="font-display text-2xl font-bold">FINISH SESSION</h2><button onClick={() => setShowFinish(false)}><X/></button></div><label className="mb-3 block text-sm">Final centre reading (tonnes)<input inputMode="decimal" value={finishCentre} onChange={e => setFinishCentre(e.target.value)} className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><label className="mb-4 block text-sm">Weighbridge gross (tonnes, optional)<input inputMode="decimal" value={ticket} onChange={e => setTicket(e.target.value)} placeholder="Enter ticket weight" className="mt-2 w-full rounded-xl border border-emerald-900 bg-[#17241d] p-3"/></label><button onClick={finish} className="w-full rounded-xl bg-[#3dde7a] py-3 font-bold text-[#07110d]">SAVE COMPLETED LOAD</button></div></div>}
  </main>;
}
