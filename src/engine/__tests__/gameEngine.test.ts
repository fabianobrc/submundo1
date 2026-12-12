import { describe, expect, it, vi } from 'vitest';
import { EXTRA_GAME_EVENTS } from '../../data/engagementData';
import {
  advanceWeek,
  attemptTerritoryInvasion,
  createNewGame,
  evaluateEndConditions,
  getDailyChallengeConfig,
  getPlayerTerritories,
  loadMetaProgress,
  migrateGameState,
  purchaseLegacyPerk,
  recordGameEndMeta,
  recruitSoldiers,
  resolveEventChoice,
  saveMetaProgress,
  TOTAL_TERRITORIES,
  VICTORY_TERRITORIES_TARGET,
} from '../index';
import { getDefaultMetaProgress } from '../meta';
import { GameDataState, MajorFactionId } from '../../types/game';

function assertInvariants(state: GameDataState): void {
  expect(Number.isFinite(state.cash)).toBe(true);
  expect(Number.isNaN(state.cash)).toBe(false);
  expect(Number.isFinite(state.respect)).toBe(true);
  expect(Number.isFinite(state.heat)).toBe(true);
  expect(state.soldiers).toBeGreaterThanOrEqual(0);
  expect(state.woundedSoldiers).toBeGreaterThanOrEqual(0);
  expect(state.imprisonedSoldiers).toBeGreaterThanOrEqual(0);
  expect(state.heat).toBeGreaterThanOrEqual(0);
  expect(state.heat).toBeLessThanOrEqual(100);
  expect(state.respect).toBeGreaterThanOrEqual(0);
  expect(state.respect).toBeLessThanOrEqual(100);
  expect(state.territories.length).toBe(TOTAL_TERRITORIES);
}

describe('Engine Rei do Submundo — Invariantes, Determinismo, Migração e Fim de Jogo', () => {
  it('mantém invariantes financeiras, de efetivo e 309 territórios ao longo de múltiplos turnos', () => {
    const factions: MajorFactionId[] = ['trafico', 'milicia', 'policia', 'bicho', 'agiota'];

    for (const fId of factions) {
      let state = createNewGame(fId, 'veterano', `TEST-INV-${fId}`);
      assertInvariants(state);

      for (let i = 0; i < 20; i += 1) {
        if (state.phase === 'GAME_OVER') break;
        if (state.pendingEvent) {
          const firstAffordable =
            state.pendingEvent.choices.find(
              (c) =>
                (c.cashDelta >= 0 || state.cash >= Math.abs(c.cashDelta)) &&
                (c.soldiersDelta >= 0 || state.soldiers >= Math.abs(c.soldiersDelta))
            ) || state.pendingEvent.choices[0];
          state = resolveEventChoice(state, firstAffordable.id);
        }
        state = recruitSoldiers(state, 2);
        const playerIds = new Set(getPlayerTerritories(state).map((t) => t.id));
        const neighborNeutral = state.territories.find(
          (t) => t.owner === 'neutro' && t.neighbors.some((n) => playerIds.has(n))
        );
        if (neighborNeutral && state.actionsRemaining > 0 && state.soldiers >= 4) {
          state = attemptTerritoryInvasion(state, neighborNeutral.id, Math.min(6, state.soldiers));
        }
        if (state.phase !== 'GAME_OVER') {
          state = advanceWeek(state);
        }
        assertInvariants(state);
      }
    }
  });

  it('é totalmente determinístico para a mesma seed e mesma sequência de ações', () => {
    const playSequence = (seed: string) => {
      let state = createNewGame('trafico', 'veterano', seed);
      for (let i = 0; i < 12; i += 1) {
        if (state.phase === 'GAME_OVER') break;
        if (state.pendingEvent) {
          state = resolveEventChoice(state, state.pendingEvent.choices[0].id);
        }
        state = recruitSoldiers(state, 2);
        const playerIds = new Set(getPlayerTerritories(state).map((t) => t.id));
        const target = state.territories.find(
          (t) => t.owner !== 'trafico' && t.neighbors.some((n) => playerIds.has(n))
        );
        if (target && state.soldiers >= 4) {
          state = attemptTerritoryInvasion(state, target.id, 4);
        }
        if (state.phase !== 'GAME_OVER') {
          state = advanceWeek(state);
        }
      }
      return state;
    };

    const runA = playSequence('RIO-DETERMINISM-42');
    const runB = playSequence('RIO-DETERMINISM-42');
    const runC = playSequence('RIO-DETERMINISM-99');

    expect(runA).toEqual(runB);
    expect(runA.rngState).not.toBe(runC.rngState);
  });

  it('migra saves legados (v8 sem seed/rngState e novos campos v9) preservando progresso válido', () => {
    const fresh = createNewGame('milicia', 'iniciante', 'SEED-BASE');
    const legacyV8 = {
      ...fresh,
      week: 14,
      cash: 42000,
    } as Partial<GameDataState>;
    delete legacyV8.seed;
    delete legacyV8.rngState;
    delete legacyV8.woundedSoldiers;
    delete legacyV8.imprisonedSoldiers;
    delete legacyV8.weeklyObjectives;
    delete legacyV8.delayedEvents;
    delete legacyV8.chapterProgress;
    delete legacyV8.epicMoments;
    delete legacyV8.mode;

    const migrated = migrateGameState(legacyV8);
    expect(migrated).not.toBeNull();
    expect(migrated!.seed).toBeTruthy();
    expect(migrated!.rngState).toBeGreaterThan(0);
    expect(migrated!.week).toBe(14);
    expect(migrated!.cash).toBe(42000);
    expect(migrated!.territories.length).toBe(TOTAL_TERRITORIES);
    expect(migrated!.woundedSoldiers).toBe(0);
    expect(migrated!.imprisonedSoldiers).toBe(0);
    expect(migrated!.weeklyObjectives?.length).toBe(3);
    expect(migrated!.delayedEvents).toEqual([]);
    expect(migrated!.chapterProgress).toBe(1);
    expect(migrated!.mode).toBe('padrao');
  });

  it('avalia corretamente as condições de fim de jogo de forma pura sem efeitos colaterais', () => {
    const base = createNewGame('bicho', 'veterano', 'SEED-END-CHECK');
    const setItemSpy = vi.fn();
    vi.stubGlobal('window', {
      localStorage: {
        setItem: setItemSpy,
        getItem: vi.fn(),
        removeItem: vi.fn(),
      },
    });

    // 1. Victory territories
    const terrWin = evaluateEndConditions({
      ...base,
      territories: base.territories.map((t, idx) =>
        idx < VICTORY_TERRITORIES_TARGET ? { ...t, owner: 'bicho' } : t
      ),
    });
    expect(terrWin.phase).toBe('GAME_OVER');
    expect(terrWin.endReason).toBe('victory_territories');

    // 2. Victory hegemony (>= 120 territories + respect >= 90 + netWorth >= 950k)
    const hegWin = evaluateEndConditions({
      ...base,
      respect: 92,
      cash: 1000000,
      territories: base.territories.map((t, idx) =>
        idx < 120 ? { ...t, owner: 'bicho' } : t
      ),
    });
    expect(hegWin.phase).toBe('GAME_OVER');
    expect(hegWin.endReason).toBe('victory_hegemony');

    // 3. Victory financial (>= 6.4M netWorth, >= 3.4M clean, >= 78 respect, >= 52 terr)
    const finWin = evaluateEndConditions({
      ...base,
      respect: 80,
      cash: 3100000,
      finance: { ...base.finance, cleanCash: 3500000 },
      territories: base.territories.map((t, idx) =>
        idx < 52 ? { ...t, owner: 'bicho' } : t
      ),
    });
    expect(finWin.phase).toBe('GAME_OVER');
    expect(finWin.endReason).toBe('victory_financial');

    // 4. Victory political (>= 90 respect, >= 3 allies, Negociador, >= 60 terr)
    const allyRivals = { ...base.rivals };
    allyRivals.trafico = { ...allyRivals.trafico, relation: 'Aliado' };
    allyRivals.milicia = { ...allyRivals.milicia, relation: 'Aliado' };
    allyRivals.agiota = { ...allyRivals.agiota, relation: 'Aliado' };
    const polWin = evaluateEndConditions({
      ...base,
      respect: 90,
      politics: { ...base.politics, currentGovernor: 'Negociador' },
      rivals: allyRivals,
      territories: base.territories.map((t, idx) =>
        idx < 60 ? { ...t, owner: 'bicho' } : t
      ),
    });
    expect(polWin.phase).toBe('GAME_OVER');
    expect(polWin.endReason).toBe('victory_political');

    // 5. Defeat heat
    const heatLoss = evaluateEndConditions({ ...base, heat: 100 });
    expect(heatLoss.phase).toBe('GAME_OVER');
    expect(heatLoss.endReason).toBe('defeat_heat');

    // 6. Defeat bankrupt
    const bankLoss = evaluateEndConditions({ ...base, cash: -20001 });
    expect(bankLoss.phase).toBe('GAME_OVER');
    expect(bankLoss.endReason).toBe('defeat_bankrupt');

    // 7. Defeat wiped
    const wipedLoss = evaluateEndConditions({
      ...base,
      soldiers: 0,
      territories: base.territories.map((t) => ({ ...t, owner: 'neutro' })),
    });
    expect(wipedLoss.phase).toBe('GAME_OVER');
    expect(wipedLoss.endReason).toBe('defeat_wiped');

    // Zero side effects in localStorage during pure evaluateEndConditions
    expect(setItemSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('atualiza objetivos semanais e agenda consequências tardias em cadeia (~8 semanas)', () => {
    const base = createNewGame('trafico', 'iniciante', 'SEED-OBJ-CHAIN');
    const withRecruitObj: GameDataState = {
      ...base,
      cash: 50000,
      weeklyObjectives: [
        {
          id: 'obj-test-recruit',
          title: 'Reforço de Tropa',
          description: 'Recrute 5 soldados.',
          metric: 'recruit',
          target: 5,
          progress: 0,
          completed: false,
          rewardCash: 2500,
          rewardRespect: 2,
          rewardHeat: 0,
        },
      ],
    };

    const recruited = recruitSoldiers(withRecruitObj, 5);
    expect(recruited.weeklyObjectives?.[0].completed).toBe(true);
    expect(recruited.weeklyObjectives?.[0].progress).toBe(5);

    const nextWeekState = advanceWeek(recruited);
    expect(nextWeekState.weeklySummary?.completedObjectives?.[0]).toContain('Reforço de Tropa');
    expect(nextWeekState.weeklyObjectives?.length).toBe(3);

    // Cadeia de evento tardio (~8 semanas)
    const chainEvent = EXTRA_GAME_EVENTS.find((ev) => ev.id === 'cadeia_informante_porto');
    expect(chainEvent).toBeDefined();
    const withPending: GameDataState = {
      ...base,
      pendingEvent: chainEvent!,
    };
    const afterChoice = resolveEventChoice(withPending, chainEvent!.choices[0].id);
    expect(afterChoice.delayedEvents?.length).toBe(1);
    expect(afterChoice.delayedEvents?.[0].triggerWeek).toBe(base.week + 8);

    // Avançando até week + 8 deve disparar exatamente o evento tardio
    let sim = afterChoice;
    for (let w = 0; w < 8; w += 1) {
      if (sim.pendingEvent && sim.pendingEvent.id !== 'cadeia_informante_porto_retorno') {
        sim = resolveEventChoice(sim, sim.pendingEvent.choices[0].id);
      }
      sim = advanceWeek(sim);
      if (sim.pendingEvent?.id === 'cadeia_informante_porto_retorno') {
        break;
      }
    }
    expect(sim.pendingEvent?.id).toBe('cadeia_informante_porto_retorno');
  });

  it('gera Desafio Diário determinístico e persiste Legado, perks e conquistas', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });

    const fixedDate = new Date('2026-12-12T12:00:00Z');
    const dailyA = getDailyChallengeConfig(fixedDate);
    const dailyB = getDailyChallengeConfig(fixedDate);
    expect(dailyA).toEqual(dailyB);
    expect(dailyA.seed).toBe('DESAFIO-2026-12-12');

    const initialMeta = getDefaultMetaProgress();
    saveMetaProgress({ ...initialMeta, legacyPoints: 120 });

    const bought = purchaseLegacyPerk('perk_caixa_reserva');
    expect(bought.purchased).toBe(true);
    expect(bought.meta.legacyPoints).toBe(60);
    expect(bought.meta.unlockedPerks).toContain('perk_caixa_reserva');

    // Campanha padrão aplica perk (+R$ 5.000); Desafio Diário ignora perks para igualdade
    const padraoRun = createNewGame('trafico', 'veterano', 'PERK-TEST', 'padrao');
    const diarioRun = createNewGame(
      dailyA.factionId,
      dailyA.difficulty,
      dailyA.seed,
      'desafio_diario'
    );
    expect(padraoRun.cash).toBeGreaterThan(15000);
    expect(diarioRun.mode).toBe('desafio_diario');
    expect(diarioRun.seed).toBe(dailyA.seed);

    // Registro de vitória em fim de campanha desbloqueia conquista e adiciona Legado
    const wonDaily = evaluateEndConditions({
      ...diarioRun,
      battlesWon: 10,
      territories: diarioRun.territories.map((t, idx) =>
        idx < VICTORY_TERRITORIES_TARGET ? { ...t, owner: diarioRun.playerFaction } : t
      ),
    });
    const metaEnd = recordGameEndMeta(wonDaily);
    expect(metaEnd.legacyEarned).toBeGreaterThan(60);
    expect(metaEnd.newlyUnlocked.some((a) => a.id === 'ach_desafio_diario')).toBe(true);
    expect(loadMetaProgress().stats.victories).toBe(1);
    expect(loadMetaProgress().dailyLeaderboard.length).toBe(1);

    vi.unstubAllGlobals();
  });
});

