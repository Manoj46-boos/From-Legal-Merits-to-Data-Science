/**
 * The scene registry — every scene type the script can call, by family.
 */
import { SceneDrawer } from './scene-context';
import { hostScene, filingCardsScene, commentPromptScene, endScreenScene } from './scenes-presenter';
import { bigTextScene, quoteCardScene } from './scenes-statement';
import { coldOpenScene, termSheetScene, standoffScene, stringsBoardScene, billPageScene, sealCrackScene, threeThingsScene } from './scenes-docs';
import { flowDiagramScene, courtVsMarketScene, durationDemoScene, riskEnginesScene, marketReboundScene, memoVsTableScene, pwermTreeScene, threeApproachesScene, accretionTrapScene, diligenceBillScene, forecastWeatherScene, stagedCapitalScene, settledOnlyScene } from './scenes-data-a';
import { twoDoorsScene, adverseSelectionScene, settlementFloorScene, scarOrObituaryScene, twoWayDiligenceScene, stateMapScene, consolidationScene, countsScene, survivesScene, narrowVerdictScene, protocolScene, twoRiskGridScene } from './scenes-data-b';

export const SCENES: Record<string, SceneDrawer> = {
  // presenter
  host: hostScene, filingCards: filingCardsScene, commentPrompt: commentPromptScene, endScreen: endScreenScene,
  // statement
  bigText: bigTextScene, quoteCard: quoteCardScene,
  // documents
  coldOpen: coldOpenScene, termSheet: termSheetScene, standoff: standoffScene, stringsBoard: stringsBoardScene, billPage: billPageScene, sealCrack: sealCrackScene, threeThings: threeThingsScene,
  // acts I–II
  flowDiagram: flowDiagramScene, courtVsMarket: courtVsMarketScene, durationDemo: durationDemoScene, riskEngines: riskEnginesScene,
  marketRebound: marketReboundScene, memoVsTable: memoVsTableScene, pwermTree: pwermTreeScene, threeApproaches: threeApproachesScene,
  accretionTrap: accretionTrapScene, diligenceBill: diligenceBillScene, forecastWeather: forecastWeatherScene, stagedCapital: stagedCapitalScene, settledOnly: settledOnlyScene,
  // acts III–VI
  twoDoors: twoDoorsScene, adverseSelection: adverseSelectionScene, settlementFloor: settlementFloorScene, scarOrObituary: scarOrObituaryScene,
  twoWayDiligence: twoWayDiligenceScene, stateMap: stateMapScene, consolidation: consolidationScene, counts: countsScene, survives: survivesScene,
  narrowVerdict: narrowVerdictScene, protocol: protocolScene, twoRiskGrid: twoRiskGridScene,
};

export const SCENE_TYPES = Object.keys(SCENES);
