/**
 * THE SCRIPT — "How to Underwrite a Lawsuit" (Litigation Finance).
 * litigation_finance_script.md structured as chapters → beats. Every beat
 * carries the verbatim voiceover paragraph plus the on-screen direction from
 * the script's [VISUAL], [BEAT], [TONE] and [SRC] notes.
 *
 * Scene families (scenes-*.ts):
 *   termSheet · standoff · filingCards · flowDiagram · courtVsMarket · durationDemo ·
 *   riskEngines · marketRebound · stringsBoard · memoVsTable · pwermTree ·
 *   threeApproaches · accretionTrap · diligenceBill · forecastWeather ·
 *   stagedCapital · settledOnly · twoDoors · adverseSelection · settlementFloor ·
 *   sealCrack · scarOrObituary · twoWayDiligence · billPage · stateMap ·
 *   consolidation · counts · survives · narrowVerdict · protocol · twoRiskGrid ·
 *   threeThings
 * Generic: host · bigText · stampCard · quoteCard · statCards · commentPrompt · endScreen
 */

export interface BeatSpec {
  /** Voiceover text (verbatim from the script) */
  vo: string;
  /** ms of silence after this beat */
  pauseAfter?: number;
  /** scene props; `sceneKey` groups consecutive beats into one continuous scene */
  scene: { type: string; sceneKey: string; [k: string]: unknown };
  /** per-beat vocal direction → TTS rate/pitch offsets */
  voStyle?: 'calm' | 'neutral' | 'urgent' | 'reveal' | 'quote' | 'advocate' | 'dry';
  /** a completely different Edge voice for this beat */
  voice?: string;
  /** duck the BGM to near-silence just before this beat's payoff line */
  dropOut?: boolean;
  /** the [SRC] citation shown with this beat (bottom-left) */
  src?: string;
}

export interface ChapterSpec {
  id: string;
  title: string;
  /** the act label on the chapter card (COLD OPEN / ACT I … / CLOSE) */
  act: string;
  beats: BeatSpec[];
  voiceKeyCi?: number;
}

/** YouTube packaging — titles for Test & Compare, the description body and tail. */
export const TITLE_OPTIONS = [
  'How to Underwrite a Lawsuit',
  'Litigation Finance: How the Numbers Actually Work',
  'The Clause That Decides Who Owns the Exit',
];
export const DESCRIPTION_BODY =
  'Litigation finance rebounded to $2.8 billion across 346 deals in 2025, selling returns that don\'t move with markets. This episode opens the underwriting machine: how a lawsuit gets priced, which risk actually decides your IRR, and the clauses that decide who owns the exit.\n\n' +
  'A consent right in a funding agreement — Burford–Sysco, $140M — is where the film begins: the claimant who wants out and the funder who wants in deeper, reading the same contract. From there: what is actually being sold, a probability-weighted expected return model and the phantom accretion trap inside it, the $100,000 look that keeps the best cases off the market, adverse selection and the free-lottery settlement floor, why a trial is a date and the calendar is the risk, and the two-risk grid that tells a diversified credit lane from a single verdict.\n\n' +
  'The Two-Risk Grid — printable, one page — is linked below.';
export const KEY_SOURCES_LINE =
  'Burford–Sysco consent right — Harvard Negotiation Law Review (Aug 2020) · Duration-risk series — Legal Funding Journal, "Managing Duration Risk in Litigation Finance" · 2025 market data — Westfleet Advisors, The Westfleet Insider · PWERM — Stout, "Fair Value Considerations for Litigation Finance Investments" · Direct private-equity study — Harvard Business School · S. 3826, 119th Congress · ILPA Operational Due Diligence Questionnaire';
export const DESCRIPTION_TAIL =
  '\n\n⏱️ RUNTIME\nChapters are in the description above (YouTube timestamps).\n\n⚖️ DISCLAIMER\nEducational content only — not investment, legal or tax advice. Figures are as cited at the time of recording; illustrative examples are labeled as such.\n\n📊 THE DATA DESK · How to Underwrite a Lawsuit';

const P = (type: string, sceneKey: string, props: Record<string, unknown> = {}, src = '') => ({
  type, sceneKey, src, ...props,
});

export const VIDEO_TITLE = 'How to Underwrite a Lawsuit';
export const CHANNEL_DEFAULT = 'The Data Desk';
export const NEXT_VIDEO_DEFAULT = 'Your Return Is a Court Date';
export const TAGS = [
  'litigation finance', 'legal finance', 'alternative investments', 'duration risk', 'portfolio diversification',
  'private credit', 'due diligence', 'LP due diligence', 'net IRR', 'DPI', 'operational due diligence',
  'Burford Capital', 'Litigation Funding Transparency Act', 'FARA', 'two-risk grid',
];
export const PINNED_COMMENT =
  'Two questions from the end of the episode, both answerable only from your own documents:\n' +
  '1) The diversified fund — private-credit-like net return, long lockup — or the single insured case, 30% headline IRR, one verdict between you and zero. Which would you actually sign, and what does your choice cost you: liquidity, upside, or sleep?\n' +
  "2) Open the last alternative-investment deck you received (any asset class). Find the line where gross becomes net, and the line where paper gains become cash distributions. If either line is missing — name it. Which number have you never been shown?\n" +
  'The Two-Risk Grid from 21:45 is linked in the description, formatted to print on one page.';
export const DESCRIPTION_HOOK =
  'Litigation finance rebounded to $2.8 billion across 346 deals in 2025, selling returns that don\'t move with markets. This episode opens the underwriting machine: how a lawsuit gets priced, which risk actually decides your IRR, and the clauses that decide who owns the exit.';

export const SCRIPT: ChapterSpec[] = [
  // ─────────────────────────────────────────────────────────────────────────────
  // 01 | THE COLD OPEN — The standoff
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch1',
    title: 'The standoff',
    act: 'Cold open',
    beats: [
      {
        vo: 'Somewhere in corporate America, a food distributor is trying to settle a lawsuit, and its own investor is trying to stop it. In court. Sysco, the company that supplies restaurants and cafeterias across the country, wants to resolve part of its antitrust litigation. Burford Capital, the largest publicly listed litigation funder in the world, has put a hundred and forty million dollars into those cases. And its contract contains a consent right: no settlement without the funder\'s approval.',
        pauseAfter: 420,
        voStyle: 'neutral',
        scene: P('termSheet', 'c1-term', { mode: 'standoff', clause: 'consent', amount: '$140M' },
          'Harvard Negotiation Law Review (Aug 2020); Miami Business Law Review — Burford–Sysco, $140M, consent right'),
      },
      {
        vo: 'Sysco\'s number, in Burford\'s view, is too low. So the funder files suit, against the company it financed, to keep the lawsuits alive.',
        pauseAfter: 600,
        voStyle: 'dry',
        scene: P('filingCards', 'c1-filings', { cards: ['THE PLAINTIFF WANTS TO SETTLE.', 'THE INVESTOR IS SUING TO STOP IT.'] },
          'Burford–Sysco matter — Harvard Negotiation Law Review (Aug 2020)'),
      },
      {
        vo: 'Sit with that alignment for a moment. The plaintiff wants out. The money wants in deeper. By the end of this episode you will know why that clause exists, what it costs, and whether an asset that behaves like this belongs anywhere near your portfolio.',
        pauseAfter: 700,
        voStyle: 'calm',
        scene: P('standoff', 'c1-alignment', { promises: true }),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 02 | ACT I — The asset that ignores the market
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch2',
    title: 'The asset that ignores the market',
    act: 'Act I',
    beats: [
      {
        vo: 'Start with what is actually being sold. Litigation finance is capital provided to a claimant or a law firm against the proceeds of a lawsuit. The defining word is non-recourse. If the case wins, the funder is paid out of the recovery, typically a multiple of what it put in. If the case loses, the funder gets nothing. There is no borrower to chase, no collateral to seize, no restructuring to negotiate. The investment either converts into cash or it evaporates.',
        pauseAfter: 560,
        scene: P('flowDiagram', 'c2-flow', { stamp: true, evaporate: true },
          'Burford Capital, "Introduction to Legal Finance"; Cambridge Associates, "Specialty Finance Investing" (accessed Dec 2026)'),
      },
      {
        vo: 'That brutality is also the sales pitch. A court does not pause for earnings season. A judge has never continued a trial because the index was having a bad quarter. Because outcomes turn on judges, juries and evidence rather than on rates and earnings, the asset class is structurally uncorrelated to public markets. For an allocator whose entire book rises and falls together, that sentence is worth real money. It is the reason this market exists.',
        pauseAfter: 620,
        scene: P('courtVsMarket', 'c2-court', {},
          'Cambridge Associates, "Specialty Finance Investing" (accessed Dec 2026)'),
      },
      {
        vo: 'But here is the first thing the brochure leaves out, and it is the most important number in this episode. Take an investment underwritten to resolve in three years at a forty-four percent internal rate of return. Now let the same case, a winner, drag on for ten years. The dollars that eventually arrive can be significantly larger than projected, and the annual return still collapses to twenty percent. Same case. Same win. More money. Half the return. In litigation finance, the verdict is not the risk that decides your outcome. The calendar is.',
        pauseAfter: 900,
        voStyle: 'dry',
        dropOut: true,
        scene: P('durationDemo', 'c2-duration', { yearA: 3, irrA: 44, yearB: 10, irrB: 20 },
          'Legal Funding Journal, "Managing Duration Risk in Litigation Finance," Pt 1 (accessed Dec 2026) — illustrative example'),
      },
      {
        vo: 'So the asset has two risk engines. Binary outcome risk: win and multiply, lose and zero. And duration risk: every extra year quietly taxes the return. Marketing departments underwrite the first. Spreadsheets die on the second. Keep both in view, because every structure, every clause, and every regulation in this story is an attempt to tame one of them.',
        pauseAfter: 620,
        scene: P('riskEngines', 'c2-engines', {},
          'Legal Funding Journal, "Managing Duration Risk," Pt 1 — duration-risk series (accessed Dec 2026)'),
      },
      {
        vo: 'The market itself just turned a corner. New commitments fell sixteen percent in 2024, to two point three billion dollars, nearly thirty percent below the 2022 peak. Then 2025 reversed it: roughly two point eight billion dollars of new commitments across three hundred and forty-six transactions, up about twenty-three percent, with thirty-nine active funders in the American commercial market. Two lean years, then a rebound. The capital is back.',
        pauseAfter: 680,
        scene: P('marketRebound', 'c2-market', { y2022: 3.2, y2024: 2.3, y2025: 2.8, deals: 346, funders: 39 },
          'Westfleet Advisors, The Westfleet Insider: 2025 Litigation Finance Market Report; Westfleet 2024 report via PR Newswire (2025)'),
      },
      {
        vo: 'One small detail belongs next to that rebound, and we will return to it. Westfleet Advisors — the market\'s scorekeeper — stopped publishing its assets-under-management figures. The industry\'s growth is measurable. Its size, apparently, is becoming a matter of discretion. File that under strings.',
        pauseAfter: 720,
        voStyle: 'dry',
        scene: P('stringsBoard', 'c2-strings', { items: ['Scorekeeper stops publishing AUM'] },
          'CFA Institute Research and Policy Center, "Litigation Finance: Industry at Crossroads" (2026)'),
      },
      {
        vo: 'Which raises the question the rest of this episode answers. If time is the real risk, and the principal is all-or-nothing, how does anyone underwrite a lawsuit to institutional standards at all? It turns out the answer involves a valuation model borrowed from venture capital, a haircut with a strange name, and a due-diligence bill that would make a private-equity associate blush.',
        pauseAfter: 700,
        voStyle: 'calm',
        scene: P('host', 'c2-question', {
          gesture: 'present', entrance: 'walk', kicker: 'THE QUESTION',
          headline: 'How do you underwrite a lawsuit?',
          sub: 'A model borrowed from venture capital · a haircut with a strange name · a six-figure look',
        }),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 03 | ACT II — The machine that prices a lawsuit
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch3',
    title: 'The machine that prices a lawsuit',
    act: 'Act II',
    beats: [
      {
        vo: 'The industry\'s first generation underwrote like lawyers, because it was lawyers: read the pleadings, judge the merits, call the case strong or weak. The current generation underwrites like credit investors. We have covered on this channel where private-credit yield comes from — a borrower\'s cash flows, priced and covenanted. This asset has no borrower cash flows. The cash flow is a future event that a court may or may not create. So the machine has to price the event itself.',
        pauseAfter: 560,
        scene: P('memoVsTable', 'c3-memo', {},
          'Dossier §1, underwriting evolution — traditional vs credit-based underwriting'),
      },
      {
        vo: 'The tool, borrowed from venture capital, is called a probability-weighted expected return model. You define every plausible ending — settlement at several levels, a favorable ruling, an unfavorable one, an appeal, a total loss — assign each a probability, forecast the cash in each branch, and weight them. The probabilities must sum to one hundred percent. The output is an expected value, discounted to today. That is the technical description. The plain-English version: it is a weighted average of futures, and it forces the phrase "strong case" to become a number somebody can be wrong about. For the investor, that is the difference between a story and an underwriting.',
        pauseAfter: 640,
        scene: P('pwermTree', 'c3-pwerm', {},
          'Stout, "Fair Value Considerations for Litigation Finance Investments" (accessed Dec 2026) — PWERM mechanics, dossier §1'),
      },
      {
        vo: 'Why this model and not the usual alternatives? Because the standard valuation toolkit fails here. Cost approach tells you what was spent, not what a claim is worth. Market approach needs comparable transactions and a liquid secondary market, and legal claims are bespoke, with no liquid market to benchmark against. So the income approach — discounted cash flow over probability-weighted scenarios — is the only method that takes the asset seriously.',
        pauseAfter: 640,
        scene: P('threeApproaches', 'c3-approaches', {},
          'Stout, "Fair Value Considerations for Litigation Finance Investments" (accessed Dec 2026)'),
      },
      {
        vo: 'There is a trap inside the model, and the largest player\'s fix for it is instructive. If you discount at the deal\'s own implied return, the asset\'s fair value can drift upward with the mere passage of time — phantom accretion, profit that reflects the clock rather than the case. Burford Capital\'s revised methodology, accepted by its auditors and the SEC staff, works differently. Discount the probability-adjusted cash flows at a standard cost of capital — eight percent is the worked example — then solve for a fixed litigation discount, a haircut calibrated so that the value at inception equals exactly the capital deployed. That same haircut governs every future mark. In plain English: the model is bolted to the price paid, so time alone cannot manufacture profit on your statement. If you are the investor reading that statement, this is the clause that lets you trust it.',
        pauseAfter: 760,
        voStyle: 'calm',
        scene: P('accretionTrap', 'c3-accretion', { rate: 8 },
          'Stout, "Fair Value Considerations for Litigation Finance Investments" — Burford Capital\'s revised fair-value methodology (accessed Dec 2026)'),
      },
      {
        vo: 'Models need inputs, and inputs expose the industry\'s strangest problem. Credible damages numbers usually require forensic accountants and technical experts, and the claimant who needs funding cannot afford the reports that would prove the claim is fundable. A chicken-and-egg problem. The elite funders\' answer is to pay for the independent expert reports themselves, before committing capital. One leading funder reportedly spends close to a hundred thousand dollars and sixty to ninety days evaluating a single opportunity. That is the price of a serious look at one case: a luxury car and a fiscal quarter, spent before a dollar is committed. For you, that number is a filter. Anyone underwriting your deal in an afternoon is telling you what their diligence is worth.',
        pauseAfter: 640,
        scene: P('diligenceBill', 'c3-bill', { cost: 100, days: '60–90' },
          'Litigation Finance Insider, "Funders, Experts, and the Chicken-and-Egg Paradox of Litigation Finance" (accessed Dec 2026)'),
      },
      {
        vo: 'The machine is also being automated. Specialist platforms now mine databases of resolved matters — sorted by jurisdiction, judge, case type and filing history — to produce outcome bands and settlement ranges at the case level, and, crucially, duration forecasts in days for specific venues. One funder, Legalist, built its sourcing around an algorithm, written by Harvard dropouts, that reads federal and state court records to predict trial outcomes. The novelty is beside the point. What matters is that duration, the risk that eats returns, is now being forecast like a weather system instead of guessed like a mood.',
        pauseAfter: 620,
        scene: P('forecastWeather', 'c3-forecast', { venues: ['D. Del.', 'S.D.N.Y.', 'N.D. Cal.', 'Harris Cty'] },
          'Criterica Intelligence, platform documentation (accessed Dec 2026); Legalist — dossier §1'),
      },
      {
        vo: 'And underneath the models sits a philosophy worth stealing. One specialist firm describes its approach as structure first, returns second: security interests, legal opinions, cash waterfalls before headline yield. It will pass on attractive rates if the structure is weak. Capital is released in stages against legal milestones, so a case that weakens mid-flight stops consuming money. The funder cannot control the verdict. It can control how much of your capital is standing in the room when the verdict arrives.',
        pauseAfter: 640,
        scene: P('stagedCapital', 'c3-staged', {},
          'WIUS Capital, "Due Diligence in Litigation Finance" (accessed Dec 2026); Clyde & Co, "Litigation Risk Insurance" (Oct 2025)'),
      },
      {
        vo: 'One circulated number deserves a correction before we go further, because it shapes every expectation in this market. The average litigation investment, you will read, resolves in thirty-plus months. Look at how that average is built: it is typically calculated on settled cases only. The matters still running — the five-year grinds, the ten-year tails — are excluded by construction, and they are precisely the cases that drag a portfolio\'s return. The true average duration of a funder\'s book is longer than the brochure, which is why the quick wins end up subsidizing the long tail. When a pitch quotes that thirty-month figure, remember which cases were left out of it: the ones still running, which are also the ones still costing you.',
        pauseAfter: 680,
        voStyle: 'dry',
        dropOut: true,
        scene: P('settledOnly', 'c3-settled', {},
          'Legal Funding Journal, "Managing Duration Risk in Litigation Finance," Pt 1 — settled-cases-only critique (accessed Dec 2026); no replacement figure exists; none is invented'),
      },
      {
        vo: 'So the machine is real, and it is expensive. Which sets up the temptation perfectly. If the machine costs six figures per case and years of infrastructure, why not skip it, pick a case yourself, and keep the fees? That shortcut is an increasingly prominent corner of this market. It is also where the evidence gets dark.',
        pauseAfter: 700,
        voStyle: 'calm',
        scene: P('host', 'c3-temptation', {
          gesture: 'think', entrance: 'walk', kicker: 'THE TEMPTATION',
          headline: 'Why not skip the machine?',
          sub: 'Keep the fees · pick a case yourself · what could go wrong',
        }),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 04 | ACT III — The shortcut and the swamp
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch4',
    title: 'The shortcut and the swamp',
    act: 'Act III',
    beats: [
      {
        vo: 'Direct-to-case investing is exactly what it sounds like: bypass the fund, finance a single lawsuit, keep the upside. The headline numbers are seductive — thirty percent internal rates of return or more, against the lower, private-credit-like returns of diversified portfolio lending. And increasingly, direct investors buy insurance for comfort. In 2024, nineteen percent of new commitments included contingent-risk insurance. The market has even grown a nascent secondary trade, so positions can sometimes be sold before resolution. Sometimes.',
        pauseAfter: 640,
        scene: P('twoDoors', 'c4-doors', { insurance: 19, secondary: true },
          'ABF Journal, "Litigation Finance\'s Institutional Inflection Point"; Westfleet 2024 report via PR Newswire (2025); Legal Funding Journal, "\'Secondary\' Investing," Pt 2 (accessed Dec 2026)'),
      },
      {
        vo: 'Here is the problem no insurance policy prices. The plaintiff and their lawyers know things about the case that you do not, and they will still know them after you wire the money. Economists call this adverse selection. A Harvard Business School study traced twenty years of direct private-equity investments at seven large institutions — deals chosen by the institutions themselves, alongside their fund commitments. The co-investments, the ones offered to them, consistently underperformed the funds. The solo deals, where the investor did its own digging and acted alone, outperformed. The researchers\' conclusion is uncomfortable: the deals made available to direct investors are disproportionately the ones the professionals would rather share. In plain English: the case that reaches your desk has usually already been somewhere else first. If you are the direct investor, your first question is not "is this a good case." It is "who passed on this, and why."',
        pauseAfter: 760,
        voStyle: 'calm',
        scene: P('adverseSelection', 'c4-adverse', { years: 20, institutions: 7 },
          'Harvard Business School, "The Disintermediation of Financial Markets: Direct Investing in Private Equity" (accessed Dec 2026) — dossier §3'),
      },
      {
        vo: 'Then there is the contract itself, which can quietly turn your client into your opponent. Consider a stylized example. A case with a potential judgment of fifty million dollars. The funding agreement guarantees the plaintiff a minimum of ten million, regardless of outcome. Now suppose the case weakens, and its expected value falls to eight million. A rational plaintiff should settle. This plaintiff will not — because the floor pays ten million either way, and a trial is now a free lottery ticket. Free for the plaintiff. Paid for by you, the funder, who owns the entire downside of the verdict. The guarantee that comforted the claimant has inverted the incentives. That is moral hazard with a dollar sign on it, and it is written into the contract at signing.',
        pauseAfter: 640,
        scene: P('settlementFloor', 'c4-floor', { judgment: 50, floor: 10, ev: 8 },
          'ABF Journal, "Litigation Finance\'s Institutional Inflection Point" — settlement-floor example, dossier §3'),
      },
      {
        vo: 'And now the story that should end the argument that sophistication alone protects you. Early in its history, Burford Capital — the largest player in the industry, the firm with the audited models and the institutional diligence — invested millions in a lawsuit that produced a judgment of eighteen billion dollars. Eighteen billion. On paper, a recovery of that size changes a firm\'s decade, and the funder held a claim on it. Then the truth emerged. The judgment had been ghostwritten by the plaintiff\'s own attorneys. The judge who signed it had been bribed. The entire proceeding was a fabrication with a court seal. Burford released all of its recovery rights. An eighteen-billion-dollar judgment was worth exactly nothing, and the most sophisticated funder in the market had been its investor.',
        pauseAfter: 900,
        voStyle: 'dry',
        scene: P('sealCrack', 'c4-mirage', { amount: '$18,000,000,000' },
          'Harvard Negotiation Law Review, "How Litigation Funders Have Improved the Quality of Settlements in America" (Aug 2020) — dossier §3; year and jurisdiction not stated'),
      },
      {
        vo: 'Diligence verifies documents. It cannot verify the integrity of the people who made them. A diversified fund absorbs a fraud like this as a scar. A single-case direct investor absorbs it as an obituary. That is the arithmetic of concentration: every failure mode in this asset class — adverse selection, moral hazard, fraud — is survivable in a portfolio and terminal in a position.',
        pauseAfter: 680,
        scene: P('scarOrObituary', 'c4-scar', {},
          'Dossier §3 — concentration arithmetic'),
      },
      {
        vo: 'One more practical trap, because it cuts the other way. A direct funder can run out of committed capital mid-case, leaving the claimant stranded with a half-funded lawsuit. So the funded party must diligence the funder: track record, sources of capital, reserves. The scrutiny runs in both directions, and most pitch decks only point it in one.',
        pauseAfter: 620,
        scene: P('twoWayDiligence', 'c4-twoway', {},
          'Dossier §3, capital adequacy; WIUS Capital due-diligence framework; Criterica Capital, "Litigation Finance Due Diligence"'),
      },
      {
        vo: 'So the shortcut is a swamp, and even the professionals get dragged into it occasionally. But everything so far assumes the rules of the game stay fixed while you play. They will not. There is a risk no underwriting machine can price, because it is the risk of the referee changing the rules mid-match — and right now, the referee is on Capitol Hill.',
        pauseAfter: 760,
        voStyle: 'calm',
        scene: P('host', 'c4-referee', {
          gesture: 'point', entrance: 'walk', kicker: 'THE RISK NO MODEL PRICES',
          headline: 'The referee is rewriting the rules.',
          sub: 'Mid-match · on Capitol Hill · and in the states',
        }),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 05 | ACT IV — The referee
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch5',
    title: 'The referee',
    act: 'Act IV',
    beats: [
      {
        vo: 'In February 2026, Senators Grassley, Tillis, Kennedy and Cornyn introduced the Litigation Funding Transparency Act of 2026. Read what it does, because the summary version undersells it. In federal class actions, multidistrict litigation, and coordinated proceedings of a hundred or more cases, it requires disclosure of the funder\'s identity, whether the funder can control litigation strategy or settlement, and whether the funder is organized outside the United States. Copies of the funding agreement go to the court, to every other party, and to the Administrative Office of the United States Courts. It bars funders from influencing strategy or settlement, and restricts access to protected discovery material. Nonprofit legal organizations and ordinary loan repayment are carved out. In plain English: your contract becomes a public filing, and your control rights become a liability. If you hold the consent clause we opened with, this bill is aimed at your hands.',
        pauseAfter: 760,
        voStyle: 'dry',
        scene: P('billPage', 'c5-s3826', {
          bill: 'S. 3826', congress: '119th Congress · 2d Session', name: 'Litigation Funding Transparency Act of 2026', introduced: 'Introduced Feb 2026 · Grassley · Tillis · Kennedy · Cornyn',
          lines: [
            'Scope: federal class actions, MDLs, coordinated cases of 100+',
            'Disclose the funder\'s identity; organized outside the U.S.?',
            'Disclose any right to control litigation strategy or settlement',
            'Agreement copies go to the court, all parties, the AO',
            'No influence on strategy or settlement; protected discovery restricted',
            'Carve-out: nonprofit legal organizations; ordinary loans',
          ],
          plain: 'Your contract becomes a public filing. Your control rights become a liability.',
        }, 'Congress.gov, S.3826, 119th Congress, introduced Feb 2026 (bill text); Senate Judiciary Committee release (Feb 2026) — provisions summarized, dossier §4'),
      },
      {
        vo: 'The second federal front is national security. H.R. 2675, the Protecting Our Courts from Foreign Manipulation Act, would bar foreign states and sovereign wealth funds from funding civil actions in American courts where they are not a named party, with dismissal as the remedy for violations. The concern already has enforcement teeth. In June 2024, the Justice Department\'s FARA unit issued an advisory opinion concluding that a law firm taking foreign money for impact litigation had to register as a foreign agent. In plain English: the source of your capital is becoming a legal fact about your case. For a sovereign fund with a quiet sleeve of legal assets, the exposure runs past fines: the case itself can be dismissed, and the funding relationship reclassified as influence.',
        pauseAfter: 700,
        voStyle: 'dry',
        scene: P('billPage', 'c5-hr2675', {
          bill: 'H.R. 2675', congress: '119th Congress · 2d Session', name: 'Protecting Our Courts from Foreign Manipulation Act', introduced: 'Reported in the House (2026)',
          lines: [
            'Bars foreign states and sovereign wealth funds from civil-action funding',
            'Applies where the foreign funder is not a named party',
            'Dismissal is the remedy for violations',
            'DOJ FARA Unit (Jun 2024): foreign-funded impact litigation → register',
          ],
          plain: 'The source of your capital is becoming a legal fact about your case.',
        }, 'GovInfo, H.R. 2675 (2026); DOJ FARA Unit advisory opinion (Jun 2024), as reported in Bloomberg Law — provisions summarized, dossier §4'),
      },
      {
        vo: 'The states are going further. Florida\'s Litigation Investment Safeguards and Transparency Act does something no disclosure rule does: it caps the economics. Under section 69.105(2), the funder\'s total recovery cannot exceed the plaintiff\'s net recovery after attorney fees and costs. The same framework bans assigning or securitizing funding agreements. Georgia\'s SB 69 requires registration and bars foreign-affiliated funders; Ohio\'s HB 105 requires registration and post-case disclosure; North Carolina\'s HB 315 bans outcome-based funding of lawsuit costs. Translate the Florida cap into human terms: the funder may never earn more than the plaintiff keeps, which makes high-risk, modest-recovery cases unfundable — the meritorious claim with a small defendant simply stops getting capital. And the securitization ban closes the exit door: in that state, the contract cannot be sold to anyone else.',
        pauseAfter: 700,
        voStyle: 'dry',
        scene: P('stateMap', 'c5-states', { cap: 69 },
          'Florida SB 1396 (LISTA), §69.105(2), bill text and analysis; GA SB 69; OH HB 105; NC HB 315 — provisions described without asserting enactment status, dossier §4'),
      },
      {
        vo: 'The second-order effect is the one allocators should price. Compliance costs fall hardest on small funders, and the research on regulatory burden links it to consolidation: fewer, larger managers, more concentrated capital. That cuts both ways. A narrower field of managers to choose from is a cost to you. A regime that legitimizes the asset class may unlock far larger institutional pools — which is a benefit to whoever is already inside.',
        pauseAfter: 620,
        scene: P('consolidation', 'c5-consolidation', {},
          'Taylor & Francis, "US Regulatory Burden, Compliance Spending, and Market Structure" (2026) — consolidation and legitimization, dossier §4'),
      },
      {
        vo: 'Regulation here is not a backdrop. It is a counterparty.',
        pauseAfter: 900,
        voStyle: 'reveal',
        dropOut: true,
        scene: P('bigText', 'c5-epigram', { lines: ['REGULATION IS NOT A BACKDROP.', ''], accent: 'IT IS A COUNTERPARTY.', kicker: 'ACT IV · THE REFEREE' }),
      },
      {
        vo: 'Which means we have now met every risk the machine can price, and several it cannot. So before anyone allocates a dollar, the strongest argument against this entire asset class deserves the floor — not a strawman, the real one, built from the industry\'s own evidence.',
        pauseAfter: 760,
        voStyle: 'calm',
        scene: P('host', 'c5-floor', {
          gesture: 'cross', entrance: 'walk', kicker: 'THE STEELMAN',
          headline: 'The case against.',
          sub: 'Not a strawman — the real one, built from the industry\'s own evidence',
        }),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 06 | ACT V — The case against
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch6',
    title: 'The case against',
    act: 'Act V',
    beats: [
      {
        vo: 'Count one. The returns are marks, not trades. With no liquid secondary market, fair value is a model output — probability-weighted cash flows, discounted and haircut using the manager\'s own assumptions. The phantom accretion problem exists precisely because these marks can drift with time rather than truth. The market\'s scorekeeper has stopped publishing assets under management. And the diligence literature flags the classic pattern: a gross IRR above twenty percent marketed alongside distributions below one times paid-in capital — paper gains, not cash. An asset class that marks itself, in the dark, is asking for trust it has not yet earned.',
        pauseAfter: 680,
        voStyle: 'advocate',
        scene: P('counts', 'c6-count1', { n: 1, title: 'The returns are marks, not trades.', notes: ['No liquid secondary market → fair value is a model output', 'Marks can drift with time, not truth', 'Scorekeeper stops publishing AUM', 'Gross IRR > 20% marketed, DPI < 1.0× distributed'] },
          'Stout fair-value note (accessed Dec 2026); CFA Institute RPC (2026); Altss, "The LP Due Diligence Checklist Framework" (2026)'),
      },
      {
        vo: 'Count two. The uncorrelation is partial. The verdict ignores the market; the collection does not. A judgment against a defendant who deteriorates through a downturn — whose industry contracts, whose balance sheet hollows out over the years your case crawls forward — is a claim on the real economy. Duration risk and collection risk are correlated risks wearing an uncorrelated costume. You may win against a company that no longer exists in a form that can pay.',
        pauseAfter: 640,
        voStyle: 'advocate',
        scene: P('counts', 'c6-count2', { n: 2, title: 'The uncorrelation is partial.', notes: ['Verdict ignores the market · collection does not', 'A judgment against a deteriorating defendant is a claim on the real economy', 'Duration and collection risk wear an uncorrelated costume'] },
          'Legal Funding Journal, "Managing Duration Risk in Litigation Finance," Pt 1 — collection risk (accessed Dec 2026)'),
      },
      {
        vo: 'Count three. The selection problem is structural, not solvable by effort. The Harvard study\'s co-investment finding says the flow of deals offered to outsiders is adversely selected by construction. Unless you can originate alone — genuinely alone, with your own machine — you are buying the professional market\'s leftovers and paying full price for them.',
        pauseAfter: 620,
        voStyle: 'advocate',
        scene: P('counts', 'c6-count3', { n: 3, title: 'The selection problem is structural.', notes: ['Deal flow offered to outsiders is adversely selected by construction', 'Originate alone — with your own machine — or buy the leftovers at full price'] },
          'HBS, "The Disintermediation of Financial Markets: Direct Investing in Private Equity" (accessed Dec 2026)'),
      },
      {
        vo: 'Count four. The asset manufactures its own political risk. When a funder sues its own client to block a settlement, the profit motive has collided with the lawyer\'s duty to the client — and that collision is exactly what animates the disclosure bills, the foreign-funding bans, and the state caps. The asset class lobbies against the regulation its own conduct invites, and the regulation, once written, can impair structures that already exist. You are underwriting Congress as much as the case.',
        pauseAfter: 640,
        voStyle: 'advocate',
        scene: P('counts', 'c6-count4', { n: 4, title: 'The asset manufactures its own political risk.', notes: ['Funder sues client to block a settlement → profit vs duty to the client', 'That collision animates the disclosure bills, foreign-funding bans and state caps', 'You are underwriting Congress as much as the case'] },
          'Miami Business Law Review, "The Dark Side of Litigation Finance" (accessed Dec 2026); Harvard Negotiation Law Review (Aug 2020) — dossier §4'),
      },
      {
        vo: 'Count five. The regulation may also break the good parts. Florida\'s cap makes legitimate, high-risk claims uneconomic. Compliance costs consolidate the market and reduce choice. Capital and cases can migrate offshore. The access-to-justice argument for this industry — that funding lets valid claimants survive a war of attrition against deep pockets — is genuinely threatened by the rules now being written. A serious skeptic does not need to believe the industry is predatory to conclude it is fragile.',
        pauseAfter: 800,
        voStyle: 'advocate',
        scene: P('counts', 'c6-count5', { n: 5, title: 'The regulation may also break the good parts.', notes: ['Florida\'s cap makes legitimate high-risk claims uneconomic', 'Compliance costs consolidate the market and reduce choice', 'Access to justice — surviving a war of attrition — is threatened'] },
          'Florida SB 1396 analysis; Taylor & Francis (2026) — dossier §4, both-sides framing'),
      },
      {
        vo: 'That is the case against, and it is strong. Here is what survives it. Courts genuinely do run through crashes; the binary engine really is uncorrelated at the verdict level. Judgment preservation insurance can now fix a date certain on which the insured can claim, converting an open-ended wait into a bounded one — a real transfer of duration risk, and nineteen percent of 2024 commitments already carried insurance. Burford\'s calibrated marks were accepted by its auditors and the SEC staff; opacity is being engineered down, not up. And the Harvard study\'s solo finding is the constructive one: investors who resolved the information problem themselves outperformed. That edge can be earned; it cannot be bought off a pitch deck.',
        pauseAfter: 680,
        voStyle: 'calm',
        scene: P('survives', 'c6-survives', {},
          'Clyde & Co, "Litigation Risk Insurance" (Oct 2025); Westfleet 2024 via PR Newswire (2025); Stout (accessed Dec 2026); HBS (accessed Dec 2026)'),
      },
      {
        vo: 'So the verdict is narrower than either side\'s marketing. Uncorrelated at the verdict. Partially correlated at the collection and at the mark. Structurally adverse-selected at the deal flow. Politically reflexive at the rules. Which means the only rational way in is the way institutions go in: as an allocator with a verification protocol, not as a believer with a wire transfer. That protocol exists. It is shorter than you think.',
        pauseAfter: 760,
        scene: P('narrowVerdict', 'c6-verdict', {},
          'Synthesis of dossier §§1–5 — the narrow verdict'),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 07 | ACT VI — The allocator's protocol
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch7',
    title: 'The allocator\'s protocol',
    act: 'Act VI',
    beats: [
      {
        vo: 'There are three doors into this asset class: a limited-partnership interest in a dedicated fund, a direct case position, or the nascent secondary market. Whichever door you use, the institutional protocol is the same, and it begins with a refusal: do not accept a stated IRR. Reconstruct performance from audited financials. Insist on net IRR, after fees and carry — the only number that describes what investors actually earned. Ask for distributions to paid-in capital, because paper gains do not pay capital calls. And benchmark against a public-market equivalent, the Kaplan-Schoar method, to learn whether the manager beat a passive index you could have bought without the lockup. A gross IRR above twenty percent with distributions below one times tells you the track record is still a hypothesis.',
        pauseAfter: 640,
        scene: P('protocol', 'c7-step1', { step: 1, doors: true },
          'Altss, "The LP Due Diligence Checklist Framework" (2026) — net vs gross, DPI red flag, Kaplan-Schoar PME, dossier §5'),
      },
      {
        vo: 'Then the gate that most often decides everything: operational due diligence. Institutions run the ILPA questionnaire — twenty-one sections covering administration, custody, compliance, cybersecurity, governance — and treat it as a veto, not a score. An unresolved disqualifying finding ends the allocation regardless of how beautiful the thesis is. Verify the administrator and auditor are independent, that collateral sits in segregated accounts at a reputable custodian, that the auditor is PCAOB-registered. Pull the manager\'s Form ADV from the SEC\'s database, check BrokerCheck, check the sanctions list. In plain English: before you underwrite the cases, underwrite the building the cases live in. The investor who skips this step does not lose money to a bad verdict. They lose it to a bad envelope.',
        pauseAfter: 660,
        scene: P('protocol', 'c7-step2', { step: 2 },
          'ILPA, Operational Due Diligence Questionnaire (accessed Dec 2026); Altss framework (2026) — 21 sections, veto gate, verification steps, dossier §5'),
      },
      {
        vo: 'Read the partnership agreement for three clauses. Key person: a weak version waits for three or more partners to leave before it triggers — a smoke alarm that waits for three rooms to burn; a strong one triggers if any single partner spends less than eighty percent of their time on the fund. Clawback: early wins followed by losses must return excess carry to you. And strike the tax-haircut reduction wherever it appears. Then the highest-signal step in the entire process, and the cheapest: call the manager\'s existing investors, without the manager on the line, and ask one question — would you commit again? The answer, and the pause before it, is diligence no questionnaire can replicate.',
        pauseAfter: 680,
        scene: P('protocol', 'c7-step3', { step: 3 },
          'Altss framework (2026) — key-person thresholds, clawback, tax haircut, LP reference calls, dossier §5'),
      },
      {
        vo: 'All of it condenses onto one page, and the page is built around the two risks from the first three minutes. The Two-Risk Grid. One axis: is your outcome pooled across many cases, or does it ride on a single verdict. The other: is the duration bounded by a date, a milestone, a policy — or open-ended. Four quadrants, and each one tells you the structure to demand, the number to ask for, and the line that should end the conversation.',
        pauseAfter: 900,
        voStyle: 'reveal',
        dropOut: true,
        scene: P('twoRiskGrid', 'c7-grid', { reveal: true },
          'Grid synthesizes dossier §§1–5: portfolio lending vs direct (refs 5, 38); calibrated marks and key-person (refs 6, 30); JPI date certain and staged capital (refs 34, 27); diligence benchmark and fraud case (refs 10, 11)'),
      },
      {
        vo: 'Pooled and bounded: the credit lane, diversified lending to law firms. Demand the net IRR and the distributions; walk away from gross-only marketing. Pooled and open-ended: the flagship fund. Demand the calibration policy behind the marks and a real key-person trigger; walk away from values that accrete with the clock. Single case and bounded: the insured position — judgment preservation insurance with a date certain, capital staged against milestones. Demand the date and the insurer\'s name; without them you own the tail. Single case and open-ended: the quadrant where the eighteen-billion-dollar judgment lived. The walk-away line is simple: if you cannot fund the hundred-thousand-dollar look, you cannot afford the position.',
        pauseAfter: 800,
        voStyle: 'calm',
        scene: P('twoRiskGrid', 'c7-grid-fill', { fill: true },
          'Dossier §§1–5 — one structure, one number, one walk-away per quadrant'),
      },
      {
        vo: 'Place any deal you have been offered on that grid, and the conversation changes. It takes about ten minutes, and it is designed to be used at your next committee meeting, not admired in a folder. The grid is in the description, formatted to print on one page.',
        pauseAfter: 760,
        scene: P('twoRiskGrid', 'c7-grid-print', { hold: true, print: true },
          'The Two-Risk Grid — printable one-page version linked in the description'),
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────────────────
  // 08 | CLOSE — Who owns the exit
  // ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'ch8',
    title: 'Who owns the exit',
    act: 'Close',
    beats: [
      {
        vo: 'We opened with a funder suing the company it financed, to stop a settlement. You can now read that standoff like an allocator. The consent clause was the funder\'s duration management — its right to refuse a quick, small exit and hold out for the underwritten one. The plaintiff\'s duty ran the other way. Neither side was confused. They had simply signed a contract in which the decision to stop belonged to two people at once.',
        pauseAfter: 640,
        voStyle: 'calm',
        scene: P('termSheet', 'c8-return', { mode: 'return', clause: 'consent', pullBack: true, amount: '$140M' },
          'Return to the opening term sheet — Burford–Sysco, Harvard Negotiation Law Review (Aug 2020)'),
      },
      {
        vo: 'When you buy a lawsuit, that clause is what you are really buying.',
        pauseAfter: 300,
        voStyle: 'dry',
        scene: P('termSheet', 'c8-return', { mode: 'return', clause: 'consent', pullBack: true, amount: '$140M', focus: true }),
      },
      {
        vo: 'The contract is not the paperwork. It is the asset.',
        pauseAfter: 900,
        voStyle: 'reveal',
        dropOut: true,
        scene: P('quoteCard', 'c8-epigram', { lines: ['The contract is not the paperwork.', ''], accent: 'It is the asset.', kicker: 'CLOSE · WHO OWNS THE EXIT' }),
      },
      {
        vo: 'What does it take to make a court case pay like an institutional asset? Three things, purchased together: the structure that protects the principal, the calendar that bounds the wait, and the verification that proves the numbers. The transformation fails wherever one of the three is skipped — and every failure in this episode, from the settlement floor to the eighteen-billion-dollar mirage to the bill on Capitol Hill, is a story about one of them being skipped.',
        pauseAfter: 700,
        scene: P('threeThings', 'c8-three', {},
          'Spine answer — structure · calendar · verification'),
      },
      {
        vo: 'Two questions before you go, and both are answerable only by you. First: the diversified fund with its private-credit-like net return and its long lockup, or the single insured case with its thirty-percent headline and one verdict between you and zero — which would you actually sign, and what does your choice cost you in liquidity, in upside, or in sleep? Second: open the last alternative-investment deck you received, any asset class, and find the line where gross becomes net and the line where paper becomes cash. If either line is missing, name it in the comments: which number have you never been shown? The answers to that second one will be more instructive than anything in this episode.',
        pauseAfter: 900,
        voStyle: 'calm',
        scene: P('commentPrompt', 'c8-questions', {
          q1: 'The diversified fund — or the single insured case?',
          q1sub: 'Which would you actually sign? What does it cost you: liquidity, upside, or sleep?',
          q2: 'Find the line where gross becomes net, and paper becomes cash.',
          q2sub: 'If either line is missing — which number have you never been shown?',
        }),
      },
      { vo: '', pauseAfter: 600, scene: P('endScreen', 'c8-end', {}) },
    ],
  },
];

export function totalBeats(): number {
  return SCRIPT.reduce((n, c) => n + c.beats.length, 0);
}

/** The retention architecture's named beats (for the upload kit + gates). */
export const RETENTION_MARKS = [
  { at: 'c1-term', label: 'Cold open — the standoff (scene in motion)' },
  { at: 'c2-duration', label: 'FIRST HARD PAYOFF — 44% → 20%' },
  { at: 'c3-settled', label: 'SELF-CORRECTION — the 30-month average' },
  { at: 'c4-mirage', label: 'NARRATIVE REVERSAL — the $18B judgment' },
  { at: 'c7-grid', label: 'ARTIFACT REVEAL — the Two-Risk Grid' },
  { at: 'c8-return', label: 'CALLBACK — return to the term sheet' },
];
