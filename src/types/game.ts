export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'EVENT_MODAL' | 'GAME_OVER';

export type MajorFactionId = 'trafico' | 'milicia' | 'policia' | 'bicho' | 'agiota';

export type MinorFactionId =
  | 'filhos_baixada'
  | 'donos_porto'
  | 'imperio_vans'
  | 'circulo_asfalto'
  | 'guardioes_fe'
  | 'maquina_politica'
  | 'rede_fantasma'
  | 'irmandade_carcere'
  | 'cla_interior'
  | 'velha_guarda';

export type FactionId = MajorFactionId | MinorFactionId;

export type FactionTier = 'major' | 'minor';

export type TerritoryOwner = FactionId | 'neutro';

export type DifficultyId = 'iniciante' | 'veterano' | 'implacavel';

export type ZoneName =
  | 'Zona Sul'
  | 'Centro'
  | 'Zona Norte'
  | 'Zona Oeste'
  | 'Baixada Fluminense'
  | 'Niterói & Leste';

export type RelationStatus = 'Aliado' | 'Neutro' | 'Hostil';

export type ActiveTab = 'exercito' | 'drogas' | 'mercado' | 'rivais' | 'cronicas';

export type BusinessType =
  | 'gatonet'
  | 'transporte'
  | 'maconha'
  | 'cocaina'
  | 'crack'
  | 'prostituicao';

export type DrugType = 'maconha' | 'cocaina' | 'crack';

export type SectorStaffRole =
  | 'contador'
  | 'fogueteiro'
  | 'soldado_crime'
  | 'gerente_boca';

export interface SectorStaffConfig {
  id: SectorStaffRole;
  name: string;
  shortDesc: string;
  influenceDetail: string;
  cost: number;
  weeklyUpkeep: number;
  maxPerSector: number;
  heatGainOnHire: number;
}

export type InternationalPartnerId = 'sulamericano' | 'mexicano' | 'europeu';

export interface DrugStock {
  maconha: number;
  cocaina: number;
  crack: number;
}

export interface BusinessConfig {
  id: BusinessType;
  name: string;
  shortDesc: string;
  installCost: number;
  baseWeeklyProfit: number;
  requiresDrug?: DrugType;
  drugKgPerWeek?: number;
  boostedProfit?: number;
  heatPerWeek: number;
  respectPerWeek: number;
  defenseBonus: number;
}

export interface WeaponItem {
  id: string;
  name: string;
  description: string;
  cost: number;
  powerPerUnit: number;
  soldiersSupported: number;
}

export interface InternationalDeal {
  id: string;
  partner: InternationalPartnerId;
  partnerName: string;
  title: string;
  description: string;
  unlockMinTerritories: number;
  cost: number;
  rewardCash: number;
  drugChanges: Partial<DrugStock>;
  weaponsGained?: { weaponId: string; qty: number };
  heatGain: number;
  respectGain: number;
  successChance: number;
}

export interface AssassinationContract {
  id: string;
  name: string;
  targetRole: string;
  description: string;
  cost: number;
  successChance: number;
  heatDeltaOnSuccess: number;
  heatDeltaOnFail: number;
  respectGain: number;
  cashReward: number;
  weakensRivals: boolean;
}

export interface FactionConfig {
  id: MajorFactionId;
  name: string;
  subtitle: string;
  tagline: string;
  description: string;
  portraitUrl: string;
  accentHex: string;
  badgeTextHex: string;
  startingCash: number;
  startingRespect: number;
  startingHeat: number;
  startingSoldiers: number;
  startingTerritoryIds: string[];
  structureName: string;
  structureDesc: string;
  ranks: string[];
  specialOpTitle: string;
  specialOpDesc: string;
  specialOpCost: number;
  specialOpHeatDelta: number;
}

export interface MinorFactionConfig {
  id: MinorFactionId;
  name: string;
  subtitle: string;
  tagline: string;
  accentHex: string;
  badgeTextHex: string;
  startingCash: number;
  startingSoldiers: number;
  startingHeat: number;
  startingTerritoryIds: string[];
}

export interface Territory {
  id: string;
  name: string;
  zone: ZoneName;
  description: string;
  x: number;
  y: number;
  neighbors: string[];
  owner: TerritoryOwner;
  baseIncome: number;
  defense: number;
  hasStructure: boolean;
  businesses?: BusinessType[];
  staff?: Partial<Record<SectorStaffRole, number>>;
  localHeat: number;
  strategicBonus: string;
  defendedWeek?: number;
}

export interface UpgradeItem {
  id: string;
  name: string;
  category: 'fachada' | 'influencia';
  description: string;
  cost: number;
  incomeBonus: number;
  heatReductionPerTurn: number;
  respectBonus: number;
  maxOwned: number;
}

export type GameMode = 'padrao' | 'desafio_diario' | 'caos';

export type WeeklyObjectiveMetric =
  | 'conquer'
  | 'win_battles'
  | 'recruit'
  | 'launder'
  | 'fortify_or_build'
  | 'espionage'
  | 'reduce_heat';

export interface WeeklyObjective {
  id: string;
  title: string;
  description: string;
  metric: WeeklyObjectiveMetric;
  target: number;
  progress: number;
  rewardCash: number;
  rewardRespect: number;
  rewardHeat: number;
  completed: boolean;
}

export interface DelayedEventPending {
  triggerWeek: number;
  event: GameEvent;
}

export interface FactionChapterDefinition {
  chapter: number;
  title: string;
  minWeek: number;
  minTerritories: number;
  minRespect: number;
  minNetWorth?: number;
  narrative: string;
  bonusCash: number;
  bonusRespect: number;
  bonusSoldiers?: number;
}

export interface EpicMoment {
  week: number;
  title: string;
  detail: string;
  impactScore: number;
}

export interface LegacyPerk {
  id: string;
  name: string;
  description: string;
  cost: number;
  bonusCash?: number;
  bonusCleanCash?: number;
  bonusSoldiers?: number;
  bonusHeat?: number;
  bonusRespect?: number;
  bonusFuzil?: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rewardLegacy: number;
  category: 'Território' | 'Finanças' | 'Combate' | 'Diplomacia' | 'Sobrevivência';
}

export interface DailyChallengeRecord {
  dateKey: string;
  seed: string;
  factionId: MajorFactionId;
  difficulty: DifficultyId;
  weeks: number;
  territoriesCount: number;
  netWorth: number;
  victory: boolean;
  score: number;
}

export interface MetaProgressState {
  legacyPoints: number;
  unlockedPerks: string[];
  unlockedAchievements: string[];
  stats: {
    totalGames: number;
    victories: number;
    defeats: number;
    bestWeeks: number | null;
    bestNetWorth: number;
    territoriesConqueredTotal: number;
    byFaction: Record<
      MajorFactionId,
      { games: number; wins: number; bestWeeks: number | null }
    >;
  };
  dailyLeaderboard: DailyChallengeRecord[];
}

export interface EventChoice {
  id: string;
  label: string;
  summary: string;
  cashDelta: number;
  respectDelta: number;
  heatDelta: number;
  soldiersDelta: number;
  conquerRandomNeutral?: boolean;
  delayedOutcome?: {
    delayWeeks: number;
    event: GameEvent;
  };
  diplomacyEffect?: {
    factionId: FactionId;
    relation?: RelationStatus;
    aggressionDelta?: number;
    truceWeeks?: number;
    cedeTerritoryId?: string;
    trustDelta?: number;
    vengeanceDelta?: number;
    paidMoney?: number;
    unpaidDebt?: boolean;
    helpAccepted?: boolean;
    creditDebtDelta?: number;
    protectionGranted?: boolean;
  };
}

export interface GameEvent {
  id: string;
  title: string;
  category: 'Segurança' | 'Submundo' | 'Política' | 'Oportunidade';
  description: string;
  minHeat?: number;
  isJackpot?: boolean;
  choices: EventChoice[];
}

export interface LogEntry {
  id: string;
  week: number;
  type: 'info' | 'income' | 'combat' | 'alert' | 'event';
  message: string;
}

export type MainWorkspaceView = 'mapa' | 'espionagem' | 'noticias' | 'financas';

export type NewsCategory = 'Invasão' | 'Morte' | 'Eleição' | 'Segurança' | 'Economia';

export interface NewsItem {
  id: string;
  week: number;
  category: NewsCategory;
  headline: string;
  body: string;
  impactSummary: string;
  major?: boolean;
}

export interface CityPoliticsState {
  currentGovernor: 'Linha Dura' | 'Populista' | 'Negociador';
  weeksUntilElection: number;
  playerSupportedCandidate: 'Linha Dura' | 'Negociador' | null;
  policePressureMod: number;
  bribeCostMod: number;
}

export interface WeeklySnapshot {
  week: number;
  label: string;
  cash: number;
  cleanCash: number;
  dirtyCash: number;
  respect: number;
  heat: number;
  revenue: number;
  expenses: number;
  netProfit: number;
}

export interface StreetLoanContract {
  id: string;
  borrowerName: string;
  principal: number;
  weeklyInterestRate: number;
  weeksRemaining: number;
  defaulted: boolean;
}

export interface FinanceState {
  cleanCash: number;
  offshoreReserve: number;
  cryptoBalance: number;
  creditDebt: number;
  activeLoans: StreetLoanContract[];
}

export type BossWeeklyActionType =
  | 'invadir'
  | 'fortificar'
  | 'recrutar'
  | 'comprar_armas'
  | 'negocio'
  | 'subornar'
  | 'financiar_rival'
  | 'espionar'
  | 'operacao_policial'
  | 'cobrar_divida'
  | 'sabotar'
  | 'propor_acordo'
  | 'recuar'
  | 'absorver_menor';

export type BossQuoteCategory =
  | 'attack'
  | 'defendWin'
  | 'defeat'
  | 'alliance'
  | 'threat'
  | 'betrayal'
  | 'deal'
  | 'retreat';

export interface BossAttributes {
  aggressiveness: number;
  greed: number;
  patience: number;
  loyalty: number;
  vengeanceDrive: number;
  intelligence: number;
  charisma: number;
  fearOfPolice: number;
  betrayalTendency: number;
  negotiationTendency: number;
  expansionTendency: number;
  fortifyTendency: number;
}

export interface BossMemory {
  territoriesLostToPlayer: number;
  attacksFromPlayer: number;
  alliancesMade: number;
  alliancesBrokenByPlayer: number;
  alliancesBrokenByBoss: number;
  moneyLoanedOrPaid: number;
  unpaidDebts: number;
  helpReceived: number;
  assassinationsAndSpyCaught: number;
  humiliations: number;
  battlesWonVsPlayer: number;
  battlesLostVsPlayer: number;
  trust: number;
  vengeance: number;
  interFactionGrudge?: Partial<Record<FactionId, number>>;
  protectionPactWith?: FactionId | null;
}

export interface FactionBossProfile {
  factionId: FactionId;
  tier: FactionTier;
  name: string;
  nickname: string;
  successorName: string;
  successorNickname: string;
  roleTitle: string;
  personality: string;
  strengths: string[];
  flaws: string[];
  warStyle: string;
  negotiationStyle: string;
  personalGoal: string;
  weakPoint: string;
  weakPointExploitTip: string;
  speechTone: string;
  baseAttributes: BossAttributes;
  quotes: Record<BossQuoteCategory, string[]>;
}

export interface RivalState {
  factionId: FactionId;
  tier: FactionTier;
  bossName: string;
  bossNickname: string;
  bossStatus: 'Ativo' | 'Preso' | 'Eliminado' | 'Sucessor';
  relation: RelationStatus;
  strength: number;
  truceWeeks: number;
  weakenedWeeks: number;
  cash: number;
  soldiers: number;
  weapons: {
    pistolas: number;
    fuzis: number;
    blindados: number;
  };
  drugStock: DrugStock;
  morale: number;
  heat: number;
  spiedUntilWeek: number;
  aggression: number;
  lastActionOnPlayer: string;
  lastActionWeek: number;
  retaliationUntilWeek?: number;
  scandalWeeks?: number;
  commsCutWeeks?: number;
  strikeWeeks?: number;
  weeklyDecision?: BossWeeklyActionType;
  weeklyDecisionLabel?: string;
  intendedActionSummary?: string;
  lastQuote?: string;
  eliminated?: boolean;
  absorbedBy?: FactionId | null;
  announcedAsNewPower?: boolean;
  attributes: BossAttributes;
  memory: BossMemory;
}

export type ThreatRiskLevel = 'Baixo' | 'Médio' | 'Alto' | 'Crítico';

export interface RivalThreat {
  id: string;
  attackerFactionId: FactionId;
  targetTerritoryId: string;
  stagingTerritoryId: string;
  detectedWeek: number;
  attackPowerBonus: number;
  reason: string;
  bossQuote?: string;
}

export interface WeeklyAttackResult {
  id: string;
  attackerFactionId: FactionId;
  territoryId: string;
  territoryName: string;
  outcome: 'defended' | 'lost' | 'aborted';
  riskAtExecution: ThreatRiskLevel;
  playerSoldiersLost: number;
  playerSoldiersWounded?: number;
  playerSoldiersImprisoned?: number;
  attackerSoldiersLost: number;
  respectDelta: number;
  businessesLost: string[];
  weaponsLost?: string[];
  structureLost: boolean;
  summary: string;
  bossQuote?: string;
}

export interface CoalitionState {
  active: boolean;
  memberIds: FactionId[];
  weeksRemaining: number;
  reason: string;
}

export type ActionResultTone = 'success' | 'danger' | 'warning' | 'info';

export interface ActionResultConsequence {
  label: string;
  tone?: 'positive' | 'negative' | 'warning' | 'neutral';
}

export interface ActionResultMetric {
  label: string;
  value: string;
  tone?: 'positive' | 'negative' | 'warning' | 'neutral';
}

export interface ActionResult {
  id: string;
  week: number;
  category: string;
  title: string;
  tone: ActionResultTone;
  summary: string;
  factionId?: FactionId;
  metrics?: ActionResultMetric[];
  consequences: ActionResultConsequence[];
  ctaLabel?: string;
}

export interface WeeklySummaryReport {
  week: number;
  territoriesGained: string[];
  territoriesLost: string[];
  attacksSuffered: WeeklyAttackResult[];
  cashDelta: number;
  grossRevenue: number;
  totalExpenses: number;
  respectDelta: number;
  heatDelta: number;
  soldiersLost: number;
  soldiersWounded: number;
  soldiersImprisoned: number;
  soldiersRecovered: number;
  soldiersRecruited: number;
  importantDeaths: string[];
  headlines: string[];
  nextWeekAlerts: string[];
  completedObjectives?: string[];
  unlockedChapterTitle?: string;
  nextWeekHook?: string;
}

export interface TurnStats {
  conqueredNames: string[];
  lostNames: string[];
  soldiersRecruited: number;
  soldiersLost: number;
  soldiersWounded: number;
  soldiersImprisoned: number;
  importantDeaths: string[];
  battlesWonThisTurn?: number;
  launderedAmount?: number;
  fortifyBuildCount?: number;
  espionageCount?: number;
  heatReducedAmount?: number;
}

export interface GameDataState {
  seed: string;
  rngState: number;
  mode?: GameMode;
  phase: GamePhase;
  mainView: MainWorkspaceView;
  playerFaction: MajorFactionId;
  difficulty: DifficultyId;
  week: number;
  cash: number;
  respect: number;
  heat: number;
  soldiers: number;
  woundedSoldiers: number;
  imprisonedSoldiers: number;
  weapons: Record<string, number>;
  drugStock: DrugStock;
  drugPrices: DrugStock;
  prostitutionNetworkLevel: number;
  actionsRemaining: number;
  maxActionsPerTurn: number;
  territories: Territory[];
  ownedUpgrades: Record<string, number>;
  rivals: Record<FactionId, RivalState>;
  politics: CityPoliticsState;
  finance: FinanceState;
  weeklyHistory: WeeklySnapshot[];
  newsFeed: NewsItem[];
  unreadNewsCount: number;
  selectedTerritoryId: string;
  activeTab: ActiveTab;
  pendingEvent: GameEvent | null;
  lastEventOutcome: string | null;
  lastActionResult: ActionResult | null;
  pendingThreats: RivalThreat[];
  coalition: CoalitionState | null;
  counterAttackBonus: Partial<Record<FactionId, number>>;
  weeklySummary: WeeklySummaryReport | null;
  turnStats: TurnStats;
  logs: LogEntry[];
  weeklyObjectives?: WeeklyObjective[];
  delayedEvents?: DelayedEventPending[];
  chapterProgress?: number;
  epicMoments?: EpicMoment[];
  nextTurnHook?: string;
  lastCapturedTerritoryId?: string | null;
  endReason:
    | 'victory_territories'
    | 'victory_hegemony'
    | 'victory_financial'
    | 'victory_political'
    | 'defeat_heat'
    | 'defeat_bankrupt'
    | 'defeat_wiped'
    | null;
  totalCashEarned: number;
  battlesWon: number;
}

export interface HighScoreRecord {
  id: string;
  seed?: string;
  factionId: MajorFactionId;
  difficulty: DifficultyId;
  weeks: number;
  cash: number;
  respect: number;
  territoriesCount: number;
  victory: boolean;
  dateIso: string;
}
