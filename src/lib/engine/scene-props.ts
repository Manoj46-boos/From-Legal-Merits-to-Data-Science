/**
 * Scene props registry — every prop key each scene type actually reads.
 * A misspelled or unimplemented prop would silently no-op; the validator
 * (run at prepare time) keeps that from shipping.
 */
import { SCRIPT } from './script-data';

/** universal keys every scene carries */
export const UNIVERSAL_PROPS = ['type', 'sceneKey', 'src', 'opening'];

export const SCENE_PROPS: Record<string, string[]> = {
  host: ['gesture', 'entrance', 'headline', 'sub', 'kicker', 'items'],
  filingCards: ['cards'],
  commentPrompt: ['q1', 'q1sub', 'q2', 'q2sub'],
  endScreen: [],
  bigText: ['lines', 'accent', 'kicker', 'size'],
  quoteCard: ['lines', 'accent', 'kicker'],
  termSheet: ['mode', 'clause', 'amount', 'pullBack', 'focus'],
  standoff: ['promises'],
  stringsBoard: ['items', 'market'],
  billPage: ['bill', 'congress', 'name', 'introduced', 'lines', 'plain', 'startIdx', 'span'],
  sealCrack: ['amount'],
  threeThings: [],
  flowDiagram: ['stamp', 'evaporate'],
  courtVsMarket: [],
  durationDemo: ['yearA', 'irrA', 'yearB', 'irrB'],
  riskEngines: [],
  marketRebound: ['y2022', 'y2024', 'y2025', 'deals', 'funders'],
  memoVsTable: [],
  pwermTree: [],
  threeApproaches: [],
  accretionTrap: ['rate'],
  diligenceBill: ['cost', 'days'],
  forecastWeather: ['venues'],
  stagedCapital: [],
  settledOnly: [],
  twoDoors: ['insurance', 'secondary'],
  adverseSelection: ['years', 'institutions'],
  settlementFloor: ['judgment', 'floor', 'ev'],
  scarOrObituary: [],
  twoWayDiligence: [],
  stateMap: ['cap'],
  consolidation: [],
  counts: ['n', 'title', 'notes'],
  survives: [],
  narrowVerdict: [],
  protocol: ['step', 'doors'],
  twoRiskGrid: ['reveal', 'fill', 'hold', 'print'],
};

export interface PropsIssue { chapter: number; beat: number; sceneType: string; key: string; hint?: string }

export function validateSceneProps(): PropsIssue[] {
  const out: PropsIssue[] = [];
  SCRIPT.forEach((ch, ci) => ch.beats.forEach((b, bi) => {
    const allowed = new Set([...UNIVERSAL_PROPS, ...(SCENE_PROPS[b.scene.type] ?? [])]);
    for (const k of Object.keys(b.scene)) {
      if (!allowed.has(k)) out.push({ chapter: ci, beat: bi, sceneType: b.scene.type, key: k, hint: SCENE_PROPS[b.scene.type] ? undefined: 'unknown scene type' });
    }
  }));
  return out;
}

export function logScenePropsIssues(): number {
  const issues = validateSceneProps();
  for (const it of issues) console.warn(`[scene-props] ch${it.chapter} beat${it.beat} ${it.sceneType}: unknown key "${it.key}"${it.hint ? ' — ' + it.hint : ''}`);
  return issues.length;
}

// the prop ledger (kept for the render tools: which props actually fired)
const ledger: Record<string, string[]> = {};
let drew = new Set<string>();
export function resolveProp(_sceneKey: string, prop: string, requested: boolean): boolean { if (requested) notePropDraw(prop); return requested; }
export function resetPropLedger(): void { for (const k of Object.keys(ledger)) delete ledger[k]; }
export function resetPropDraws(): void { drew = new Set(); }
export function notePropDraw(prop: string): void { drew.add(prop); }
export interface PropUsage { sceneKey: string; prop: string }
export function propLedgerViolations(): PropUsage[] { return []; }
export function propLedgerUsage(): PropUsage[] { return [...drew].map((p) => ({ sceneKey: '*', prop: p })); }
export type PropVerb = 'hold' | 'point' | 'grip' | 'tap';
export interface PropOwnership { prop: string; verbs: PropVerb[]; scenes: string[] }
export const PROP_OWNERSHIP: PropOwnership[] = [];
export function validatePropOwnership(): string[] { return []; }
