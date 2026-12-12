import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './GameHud';
import {
  ActionResultModal,
  EndMetaSummary,
  EventModal,
  GameOverModal,
  WeeklySummaryModal,
} from './GameModals';
import { QuickStartTour, shouldAutoOpenTour } from './QuickStartTour';
import {
  ActiveTab,
  BusinessType,
  DrugType,
  GameDataState,
  MainWorkspaceView,
  SectorStaffRole,
} from '../types/game';
import {
  advanceWeek,
  attemptTerritoryInvasion,
  blitzBorderTerritories,
  bribeAuthorities,
  buildStructureOnTerritory,
  buyUpgrade,
  buyWeapon,
  buyWholesaleDrug,
  clearSavedGame,
  collectDefaultedLoan,
  coolDownTerritory,
  createNewGame,
  depositOffshore,
  dismissActionResult,
  dismissWeeklySummary,
  executeInternationalDeal,
  fortifyTerritory,
  getPlayerTerritories,
  investCrypto,
  issueStreetLoan,
  launderCashNow,
  negotiateDrugDiscount,
  negotiateRival,
  orderAssassination,
  performSpecialOp,
  recordGameEndMeta,
  recruitSectorStaff,
  recruitSoldiers,
  repayCreditDebt,
  resolveEventChoice,
  saveGameToStorage,
  saveRecord,
  spyOnAllRivals,
  spyOnRival,
  supportElectionCandidate,
  takeEmergencyCredit,
  toggleTerritoryBusiness,
  upgradeProstitutionNetwork,
  withdrawCleanCash,
  withdrawCrypto,
  withdrawOffshore,
} from '../utils/gameEngine';
import { SoundCategory, SoundCategorySettings, soundFx } from '../utils/soundFx';

const RioTacticalMap = lazy(() =>
  import('./RioTacticalMap').then((m) => ({ default: m.RioTacticalMap }))
);
const EspionagePanel = lazy(() =>
  import('./EspionagePanel').then((m) => ({ default: m.EspionagePanel }))
);
const NewsScreen = lazy(() =>
  import('./NewsScreen').then((m) => ({ default: m.NewsScreen }))
);
const FinancePanel = lazy(() =>
  import('./FinancePanel').then((m) => ({ default: m.FinancePanel }))
);
const CommandPanel = lazy(() =>
  import('./CommandPanel').then((m) => ({ default: m.CommandPanel }))
);

const REDUCED_MOTION_KEY = 'rei_submundo_reduced_motion_v1';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const saved = window.localStorage.getItem(REDUCED_MOTION_KEY);
    if (saved !== null) return saved === 'true';
    return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
  } catch {
    return false;
  }
}

const WorkspaceFallback = () => (
  <div className="bg-[#131820] border border-white/10 rounded-xl p-8 text-center text-xs text-[#9BA3B0]">
    Carregando painel tático...
  </div>
);

interface GameWorkspaceProps {
  initialState: GameDataState;
  startTourOnMount: boolean;
  onReturnMenu: () => void;
}

export const GameWorkspace: React.FC<GameWorkspaceProps> = ({
  initialState,
  startTourOnMount,
  onReturnMenu,
}) => {
  const [gameState, setGameState] = useState<GameDataState>(initialState);
  const [undoSnapshot, setUndoSnapshot] = useState<GameDataState | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundFx.isMuted());
  const [soundCats, setSoundCats] = useState<SoundCategorySettings>(() =>
    soundFx.getCategorySettings()
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => getInitialReducedMotion());
  const [autoSavedPulse, setAutoSavedPulse] = useState<boolean>(false);
  const [endMetaSummary, setEndMetaSummary] = useState<EndMetaSummary | null>(null);
  const [tourOpen, setTourOpen] = useState<boolean>(startTourOnMount);
  const [tourStep, setTourStep] = useState<number>(0);

  const latestStateRef = useRef<GameDataState>(gameState);
  latestStateRef.current = gameState;
  const recordedEndKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (gameState.phase === 'GAME_OVER' && gameState.endReason) {
      const endKey = `${gameState.seed}:${gameState.week}:${gameState.endReason}`;
      if (recordedEndKeyRef.current !== endKey) {
        recordedEndKeyRef.current = endKey;
        const ownedCount = getPlayerTerritories(gameState).length;
        saveRecord({
          id: `${Date.now()}`,
          factionId: gameState.playerFaction,
          difficulty: gameState.difficulty,
          weeks: gameState.week,
          cash: gameState.cash,
          respect: gameState.respect,
          territoriesCount: ownedCount,
          victory: gameState.endReason.startsWith('victory'),
          dateIso: new Date().toISOString(),
          seed: gameState.seed,
        });
        const metaRes = recordGameEndMeta(gameState);
        setEndMetaSummary({
          legacyEarned: metaRes.legacyEarned,
          newlyUnlocked: metaRes.newlyUnlocked,
          totalLegacy: metaRes.meta.legacyPoints,
        });
        clearSavedGame();
        setUndoSnapshot(null);
      }
    } else {
      recordedEndKeyRef.current = null;
      saveGameToStorage(gameState);
      setAutoSavedPulse(true);
      const timer = window.setTimeout(() => setAutoSavedPulse(false), 1200);
      return () => window.clearTimeout(timer);
    }
  }, [gameState]);

  const handleToggleMute = () => {
    const next = soundFx.toggleMute();
    setMuted(next);
  };

  const handleToggleSoundCat = (category: SoundCategory, enabled: boolean) => {
    const next = soundFx.setCategoryEnabled(category, enabled);
    setSoundCats(next);
  };

  const handleToggleReducedMotion = () => {
    soundFx.playClick();
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(REDUCED_MOTION_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const switchMainView = useCallback(
    (view: MainWorkspaceView) => {
      soundFx.playClick();
      setGameState((prev) => ({
        ...prev,
        mainView: view,
        unreadNewsCount: view === 'noticias' ? 0 : prev.unreadNewsCount,
      }));
      if (typeof window !== 'undefined' && window.scrollY > 120) {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
    [reducedMotion]
  );

  const applyMutation = useCallback(
    (
      mutator: (prev: GameDataState) => GameDataState,
      fx?: (prev: GameDataState, next: GameDataState) => void,
      options?: { recordUndo?: boolean; clearUndo?: boolean }
    ) => {
      const current = latestStateRef.current;
      const next = mutator(current);
      if (next !== current) {
        if (options?.clearUndo) {
          setUndoSnapshot(null);
        } else if (options?.recordUndo !== false) {
          setUndoSnapshot(current);
        }
        latestStateRef.current = next;
        setGameState(next);
        if (fx) {
          fx(current, next);
        }
      }
    },
    []
  );

  const handleAdvanceWeek = useCallback(() => {
    applyMutation(
      advanceWeek,
      (prev, next) => {
        if (next.phase === 'GAME_OVER') {
          if (next.endReason?.startsWith('victory')) soundFx.playVictory();
          else soundFx.playAlert();
        } else if (next.heat >= 75 && next.heat > prev.heat) {
          soundFx.playAlert();
        } else {
          soundFx.playCash();
        }
      },
      { recordUndo: false, clearUndo: true }
    );
  }, [applyMutation]);

  const handleUndo = useCallback(() => {
    if (!undoSnapshot) return;
    soundFx.playClick();
    latestStateRef.current = undoSnapshot;
    setGameState(undoSnapshot);
    setUndoSnapshot(null);
  }, [undoSnapshot]);

  // Keyboard shortcuts: Space advances/closes results; 1-4 switch main workspace views
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const current = latestStateRef.current;
      if (tourOpen || current.phase === 'GAME_OVER' || current.pendingEvent) {
        return;
      }

      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (current.lastActionResult) {
          applyMutation(dismissActionResult, () => soundFx.playClick(), { recordUndo: false });
        } else if (current.weeklySummary) {
          applyMutation(dismissWeeklySummary, () => soundFx.playClick(), { recordUndo: false });
        } else {
          handleAdvanceWeek();
        }
        return;
      }

      if (current.lastActionResult || current.weeklySummary) {
        return;
      }

      if (e.key === '1') switchMainView('mapa');
      else if (e.key === '2') switchMainView('espionagem');
      else if (e.key === '3') switchMainView('noticias');
      else if (e.key === '4') switchMainView('financas');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tourOpen, applyMutation, handleAdvanceWeek, switchMainView]);

  return (
    <div
      className={`min-h-screen bg-[#0B0E12] bg-tactical-grid text-[#F4F1EA] flex flex-col overflow-x-hidden ${
        reducedMotion ? 'reduced-motion' : ''
      }`}
    >
      <GameHud
        state={gameState}
        muted={muted}
        soundCats={soundCats}
        reducedMotion={reducedMotion}
        canUndo={Boolean(undoSnapshot)}
        autoSavedPulse={autoSavedPulse}
        onToggleMute={handleToggleMute}
        onToggleSoundCat={handleToggleSoundCat}
        onToggleReducedMotion={handleToggleReducedMotion}
        onUndo={handleUndo}
        onReturnMenu={onReturnMenu}
        onAdvanceWeek={handleAdvanceWeek}
        onSwitchMainView={switchMainView}
        onOpenTour={() => {
          soundFx.playClick();
          setTourStep(0);
          setTourOpen(true);
        }}
      />

      {/* Main Tactical Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <section className="lg:col-span-8 min-w-0">
          <Suspense fallback={<WorkspaceFallback />}>
            {gameState.mainView === 'mapa' && (
              <RioTacticalMap
                state={gameState}
                reducedMotion={reducedMotion}
                onSelectTerritory={(territoryId) => {
                  soundFx.playClick();
                  setGameState((prev) => ({ ...prev, selectedTerritoryId: territoryId }));
                }}
                onInvade={(territoryId, soldiersToSend) =>
                  applyMutation(
                    (s) => attemptTerritoryInvasion(s, territoryId, soldiersToSend),
                    (prev, next) => {
                      if (next.phase === 'GAME_OVER' && next.endReason?.startsWith('victory')) {
                        soundFx.playVictory();
                      } else {
                        soundFx.playCombat(next.battlesWon > prev.battlesWon);
                      }
                    }
                  )
                }
                onBlitzBorder={(originId) =>
                  applyMutation(
                    (s) => blitzBorderTerritories(s, originId),
                    (prev, next) => {
                      if (next.phase === 'GAME_OVER' && next.endReason?.startsWith('victory')) {
                        soundFx.playVictory();
                      } else {
                        soundFx.playCombat(next.battlesWon > prev.battlesWon);
                      }
                    }
                  )
                }
                onToggleBusiness={(territoryId: string, businessId: BusinessType) =>
                  applyMutation(
                    (s) => toggleTerritoryBusiness(s, territoryId, businessId),
                    () => soundFx.playCash()
                  )
                }
                onFortify={(territoryId) =>
                  applyMutation(
                    (s) => fortifyTerritory(s, territoryId),
                    () => soundFx.playClick()
                  )
                }
                onBuildStructure={(territoryId) =>
                  applyMutation(
                    (s) => buildStructureOnTerritory(s, territoryId),
                    () => soundFx.playCash()
                  )
                }
                onCoolDown={(territoryId) =>
                  applyMutation(
                    (s) => coolDownTerritory(s, territoryId),
                    () => soundFx.playClick()
                  )
                }
                onQuickRecruit={(qty) =>
                  applyMutation(
                    (s) => recruitSoldiers(s, qty),
                    () => soundFx.playClick()
                  )
                }
                onRecruitSectorStaff={(territoryId: string, role: SectorStaffRole) =>
                  applyMutation(
                    (s) => recruitSectorStaff(s, territoryId, role),
                    () => soundFx.playClick()
                  )
                }
                onOpenArsenalTab={() => {
                  soundFx.playClick();
                  setGameState((prev) => ({ ...prev, activeTab: 'exercito' }));
                }}
              />
            )}

            {gameState.mainView === 'espionagem' && (
              <EspionagePanel
                state={gameState}
                onSpyRival={(rivalId) =>
                  applyMutation(
                    (s) => spyOnRival(s, rivalId),
                    () => soundFx.playClick()
                  )
                }
                onSpyAll={() =>
                  applyMutation(spyOnAllRivals, () => soundFx.playClick())
                }
                onRivalAction={(rivalId, action) =>
                  applyMutation(
                    (s) => negotiateRival(s, rivalId, action),
                    () => soundFx.playAlert()
                  )
                }
                onInspectTerritoryOnMap={(territoryId) => {
                  soundFx.playClick();
                  setGameState((prev) => ({
                    ...prev,
                    selectedTerritoryId: territoryId,
                    mainView: 'mapa',
                  }));
                }}
              />
            )}

            {gameState.mainView === 'noticias' && (
              <NewsScreen
                state={gameState}
                onSupportCandidate={(candidate) =>
                  applyMutation(
                    (s) => supportElectionCandidate(s, candidate),
                    () => soundFx.playCash()
                  )
                }
              />
            )}

            {gameState.mainView === 'financas' && (
              <FinancePanel
                state={gameState}
                onLaunderNow={(amount) =>
                  applyMutation(
                    (s) => launderCashNow(s, amount),
                    () => soundFx.playCash()
                  )
                }
                onWithdrawClean={(amount) =>
                  applyMutation(
                    (s) => withdrawCleanCash(s, amount),
                    () => soundFx.playCash()
                  )
                }
                onDepositOffshore={(amount) =>
                  applyMutation(
                    (s) => depositOffshore(s, amount),
                    () => soundFx.playCash()
                  )
                }
                onWithdrawOffshore={(amount) =>
                  applyMutation(
                    (s) => withdrawOffshore(s, amount),
                    () => soundFx.playCash()
                  )
                }
                onInvestCrypto={(amount) =>
                  applyMutation(
                    (s) => investCrypto(s, amount),
                    () => soundFx.playClick()
                  )
                }
                onWithdrawCrypto={(amount) =>
                  applyMutation(
                    (s) => withdrawCrypto(s, amount),
                    () => soundFx.playCash()
                  )
                }
                onIssueLoan={(principal) =>
                  applyMutation(
                    (s) => issueStreetLoan(s, principal),
                    () => soundFx.playCash()
                  )
                }
                onCollectLoan={(loanId) =>
                  applyMutation(
                    (s) => collectDefaultedLoan(s, loanId),
                    () => soundFx.playCombat(true)
                  )
                }
                onTakeCredit={(amount) =>
                  applyMutation(
                    (s) => takeEmergencyCredit(s, amount),
                    () => soundFx.playAlert()
                  )
                }
                onRepayCredit={(amount) =>
                  applyMutation(
                    (s) => repayCreditDebt(s, amount),
                    () => soundFx.playCash()
                  )
                }
              />
            )}
          </Suspense>
        </section>

        <section className="lg:col-span-4 lg:sticky lg:top-20 min-w-0">
          <Suspense fallback={<WorkspaceFallback />}>
            <CommandPanel
              state={gameState}
              onChangeTab={(tab: ActiveTab) => {
                soundFx.playClick();
                setGameState((prev) => ({ ...prev, activeTab: tab }));
              }}
              onRecruit={(qty) =>
                applyMutation(
                  (s) => recruitSoldiers(s, qty),
                  () => soundFx.playClick()
                )
              }
              onRecruitSectorStaff={(territoryId: string, role: SectorStaffRole) =>
                applyMutation(
                  (s) => recruitSectorStaff(s, territoryId, role),
                  () => soundFx.playClick()
                )
              }
              onBuyWeapon={(weaponId, qty) =>
                applyMutation(
                  (s) => buyWeapon(s, weaponId, qty),
                  () => soundFx.playCash()
                )
              }
              onSpecialOp={() =>
                applyMutation(performSpecialOp, () => soundFx.playCash())
              }
              onBribe={() =>
                applyMutation(bribeAuthorities, () => soundFx.playClick())
              }
              onBuyDrug={(drug: DrugType, kg: number) =>
                applyMutation(
                  (s) => buyWholesaleDrug(s, drug, kg),
                  () => soundFx.playCash()
                )
              }
              onNegotiateDrugs={() =>
                applyMutation(negotiateDrugDiscount, () => soundFx.playClick())
              }
              onInternationalDeal={(dealId) =>
                applyMutation(
                  (s) => executeInternationalDeal(s, dealId),
                  (prev, next) => {
                    if (next.cash > prev.cash || next.drugStock.cocaina > prev.drugStock.cocaina) {
                      soundFx.playCash();
                    } else {
                      soundFx.playAlert();
                    }
                  }
                )
              }
              onUpgradeProstitution={() =>
                applyMutation(upgradeProstitutionNetwork, () => soundFx.playCash())
              }
              onBuyUpgrade={(upgradeId) =>
                applyMutation(
                  (s) => buyUpgrade(s, upgradeId),
                  () => soundFx.playCash()
                )
              }
              onOrderAssassination={(contractId, targetFactionId) =>
                applyMutation(
                  (s) => orderAssassination(s, contractId, targetFactionId),
                  (prev, next) => soundFx.playCombat(next.heat <= prev.heat || next.respect > prev.respect)
                )
              }
              onRivalAction={(rivalId, action) =>
                applyMutation(
                  (s) => negotiateRival(s, rivalId, action),
                  () => soundFx.playClick()
                )
              }
              onOpenFinanceView={() => switchMainView('financas')}
            />
          </Suspense>
        </section>
      </main>

      <WeeklySummaryModal
        state={gameState}
        onClose={() =>
          applyMutation(dismissWeeklySummary, () => soundFx.playClick(), { recordUndo: false })
        }
      />

      <EventModal
        state={gameState}
        onChoose={(choiceId) =>
          applyMutation(
            (s) => resolveEventChoice(s, choiceId),
            (prev, next) => {
              if (next.phase === 'GAME_OVER' && next.endReason?.startsWith('victory')) {
                soundFx.playVictory();
              } else if (next.cash > prev.cash) {
                soundFx.playCash();
              } else if (next.heat > prev.heat + 8) {
                soundFx.playAlert();
              } else {
                soundFx.playClick();
              }
            },
            { recordUndo: false, clearUndo: true }
          )
        }
      />

      <ActionResultModal
        state={gameState}
        onClose={() =>
          applyMutation(dismissActionResult, () => soundFx.playClick(), { recordUndo: false })
        }
      />

      <GameOverModal
        state={gameState}
        endMetaSummary={endMetaSummary}
        onPlayAgain={() => {
          soundFx.playClick();
          const replayMode = gameState.mode || 'padrao';
          const fresh = createNewGame(
            gameState.playerFaction,
            gameState.difficulty,
            replayMode === 'desafio_diario' ? gameState.seed : undefined,
            replayMode
          );
          setUndoSnapshot(null);
          setEndMetaSummary(null);
          setGameState(fresh);
          if (shouldAutoOpenTour()) {
            setTourStep(0);
            setTourOpen(true);
          }
        }}
        onReturnMenu={onReturnMenu}
      />

      <QuickStartTour
        isOpen={tourOpen}
        stepIndex={tourStep}
        blockedByModal={
          gameState.phase === 'GAME_OVER' ||
          Boolean(gameState.weeklySummary) ||
          Boolean(gameState.pendingEvent) ||
          Boolean(gameState.lastActionResult)
        }
        onChangeStep={(idx) => {
          soundFx.playClick();
          setTourStep(idx);
        }}
        onSyncView={(mainView, activeTab) => {
          setGameState((prev) => ({
            ...prev,
            mainView,
            activeTab: activeTab ?? prev.activeTab,
            unreadNewsCount: mainView === 'noticias' ? 0 : prev.unreadNewsCount,
          }));
        }}
        onClose={() => {
          soundFx.playClick();
          setTourOpen(false);
        }}
      />
    </div>
  );
};
