import { register } from 'node:module';
import type { DifficultyId, GameDataState, MajorFactionId } from '../src/types/game';

// Stub static .webp imports so Node/tsx can import src/data/gameData.ts cleanly
const loaderCode = `
export async function load(url, context, nextLoad) {
  if (url.endsWith('.webp') || url.endsWith('.png') || url.endsWith('.jpg')) {
    return {
      format: 'module',
      shortCircuit: true,
      source: 'export default "asset-stub.webp";',
    };
  }
  return nextLoad(url, context);
}
`;
register(`data:text/javascript,${encodeURIComponent(loaderCode)}`, import.meta.url);

// Provide minimal localStorage stub for headless Node runs
const memStore = new Map<string, string>();
if (typeof (globalThis as Record<string, unknown>).window === 'undefined') {
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (k: string) => memStore.get(k) ?? null,
      setItem: (k: string, v: string) => memStore.set(k, v),
      removeItem: (k: string) => memStore.delete(k),
    },
  };
}

type BotProfile = 'passivo' | 'expansionista' | 'economico';

interface SimMetrics {
  endReason: string;
  weeks: number;
  territories: number;
  cash: number;
  nanDetected: boolean;
  invalidEventDetected: boolean;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

async function runSimulation() {
  const args = process.argv.slice(2);
  const gamesArgIdx = args.indexOf('--games');
  const gamesPerCell = gamesArgIdx >= 0 ? Math.max(1, Number(args[gamesArgIdx + 1]) || 30) : 30;
  const maxWeeks = 200;

  const engine = await import('../src/engine/index.ts');
  const data = await import('../src/data/gameData.ts');

  const difficulties: DifficultyId[] = ['iniciante', 'veterano', 'implacavel'];
  const bots: BotProfile[] = ['passivo', 'expansionista', 'economico'];
  const factions: MajorFactionId[] = [...data.MAJOR_FACTION_IDS];

  let totalGames = 0;
  let totalNaNs = 0;
  let totalInvalidEvents = 0;

  const playOneGame = (
    factionId: MajorFactionId,
    difficulty: DifficultyId,
    bot: BotProfile,
    seed: string
  ): SimMetrics => {
    let state: GameDataState = engine.createNewGame(factionId, difficulty, seed);
    let nanDetected = false;
    let invalidEventDetected = false;

    const handleEventIfPending = () => {
      if (!state.pendingEvent) return;
      if (!state.pendingEvent.choices || state.pendingEvent.choices.length === 0) {
        invalidEventDetected = true;
        return;
      }
      const affordable = state.pendingEvent.choices.filter(
        (c) =>
          (c.cashDelta >= 0 || state.cash >= Math.abs(c.cashDelta)) &&
          (c.soldiersDelta >= 0 || state.soldiers >= Math.abs(c.soldiersDelta))
      );
      const pool = affordable.length > 0 ? affordable : state.pendingEvent.choices;
      const scored = [...pool].sort((a, b) => {
        if (bot === 'economico') {
          return b.cashDelta - b.heatDelta * 120 - (a.cashDelta - a.heatDelta * 120);
        }
        return b.respectDelta * 300 + b.soldiersDelta * 400 + b.cashDelta - (a.respectDelta * 300 + a.soldiersDelta * 400 + a.cashDelta);
      });
      state = engine.resolveEventChoice(state, scored[0].id);
    };

    const isOver = (s: GameDataState): boolean => s.phase === 'GAME_OVER';

    for (let w = 0; w < maxWeeks; w += 1) {
      if (isOver(state)) break;
      handleEventIfPending();
      if (isOver(state)) break;

      if (bot === 'passivo') {
        if (state.heat >= 70 && state.cash >= engine.getBribeCost(state) && state.actionsRemaining > 0) {
          state = engine.bribeAuthorities(state);
        }
      } else if (bot === 'expansionista') {
        if (state.heat >= 60 && state.cash >= engine.getBribeCost(state) && state.actionsRemaining > 0) {
          state = engine.bribeAuthorities(state);
        }
        if ((state.ownedUpgrades.advogado || 0) < 2 && state.cash >= 16000 && state.actionsRemaining > 0) {
          state = engine.buyUpgrade(state, 'advogado');
        }
        const ownTerrs = engine.getPlayerTerritories(state);
        const lowIncomeBizTarget = ownTerrs.find((t) => (t.businesses || []).length === 0);
        if (ownTerrs.length < 32 && lowIncomeBizTarget && state.cash >= 6500 && state.actionsRemaining > 0) {
          state = engine.toggleTerritoryBusiness(state, lowIncomeBizTarget.id, 'transporte');
        }
        if (state.soldiers < 32 && state.cash >= engine.getSoldierUnitCost(state.playerFaction) * 5 && state.actionsRemaining > 0) {
          state = engine.recruitSoldiers(state, 5);
        }
        if (state.cash >= 18000 && (state.weapons.fuzil_762 || 0) < 5 && state.actionsRemaining > 0) {
          state = engine.buyWeapon(state, 'fuzil_762', 1);
        }
        let guard = 0;
        while (state.actionsRemaining > 0 && state.soldiers >= 6 && state.heat < 76 && !isOver(state) && guard < 2) {
          guard += 1;
          const ownSet = new Set(engine.getPlayerTerritories(state).map((t) => t.id));
          const borderTargets = state.territories
            .filter((t) => t.owner !== state.playerFaction && t.neighbors.some((n) => ownSet.has(n)))
            .map((t) => {
              const send = Math.min(state.soldiers, Math.max(6, Math.ceil(state.soldiers * 0.5)));
              const odds = engine.calculateInvasionOdds(state, t, send);
              const score = odds.winChance + (t.owner === 'neutro' ? 12 : 0);
              return { t, send, odds, score };
            })
            .filter((item) => state.cash >= item.odds.cost && item.odds.winChance >= 50)
            .sort((a, b) => b.score - a.score);

          if (borderTargets.length === 0) break;
          state = engine.attemptTerritoryInvasion(state, borderTargets[0].t.id, borderTargets[0].send);
        }
      } else if (bot === 'economico') {
        if (state.heat >= 48 && state.cash >= engine.getBribeCost(state) && state.actionsRemaining > 0) {
          state = engine.bribeAuthorities(state);
        }
        if (state.cash > 20000) {
          state = engine.launderCashNow(state, Math.min(24000, state.cash - 10000));
        }
        if (state.finance.cleanCash > 50000) {
          state = engine.depositOffshore(state, 35000);
        }
        if (!state.politics.playerSupportedCandidate && state.cash >= 16000) {
          state = engine.supportElectionCandidate(state, 'Negociador');
        }
        const ownTerrs = engine.getPlayerTerritories(state);
        const emptyTerr = ownTerrs.find((t) => (t.businesses || []).length < 2);
        if (emptyTerr && state.cash >= 6000 && state.actionsRemaining > 0) {
          const bizChoice = (emptyTerr.businesses || []).includes('transporte') ? 'gatonet' : 'transporte';
          state = engine.toggleTerritoryBusiness(state, emptyTerr.id, bizChoice);
        }
        if ((state.ownedUpgrades.lava_jato || 0) < 3 && state.cash >= 14000 && state.actionsRemaining > 0) {
          state = engine.buyUpgrade(state, 'lava_jato');
        } else if ((state.ownedUpgrades.advogado || 0) < 2 && state.cash >= 16000 && state.actionsRemaining > 0) {
          state = engine.buyUpgrade(state, 'advogado');
        } else if ((state.ownedUpgrades.construtora || 0) < 2 && state.cash >= 34000 && state.actionsRemaining > 0) {
          state = engine.buyUpgrade(state, 'construtora');
        }
        if (state.soldiers < 26 && state.cash >= engine.getSoldierUnitCost(state.playerFaction) * 5 && state.actionsRemaining > 0) {
          state = engine.recruitSoldiers(state, 5);
        }
        let guard = 0;
        const targetCap = state.respect < 78 ? 62 : 55;
        while (state.actionsRemaining > 0 && state.soldiers >= 7 && state.cash >= 8500 && ownTerrs.length < targetCap && state.heat < 70 && !isOver(state) && guard < 2) {
          guard += 1;
          const ownSet = new Set(engine.getPlayerTerritories(state).map((t) => t.id));
          const safeTargets = state.territories
            .filter((t) => t.owner !== state.playerFaction && t.neighbors.some((n) => ownSet.has(n)))
            .map((t) => {
              const send = Math.min(state.soldiers, Math.max(6, Math.ceil(state.soldiers * 0.5)));
              const odds = engine.calculateInvasionOdds(state, t, send);
              const score = t.baseIncome + (t.owner === 'neutro' ? 400 : 0);
              return { t, send, odds, score };
            })
            .filter((item) => state.cash >= item.odds.cost + 2000 && item.odds.winChance >= 56)
            .sort((a, b) => b.score - a.score);
          if (safeTargets.length === 0) break;
          state = engine.attemptTerritoryInvasion(state, safeTargets[0].t.id, safeTargets[0].send);
        }
      }

      if (isOver(state)) break;
      state = engine.advanceWeek(state);

      if (
        Number.isNaN(state.cash) ||
        !Number.isFinite(state.cash) ||
        state.soldiers < 0 ||
        state.territories.length !== engine.TOTAL_TERRITORIES
      ) {
        nanDetected = true;
      }
    }

    return {
      endReason: state.endReason || 'timeout',
      weeks: state.week,
      territories: engine.getPlayerTerritories(state).length,
      cash: state.cash,
      nanDetected,
      invalidEventDetected,
    };
  };

  console.log(`\n=== SIMULAÇÃO REI DO SUBMUNDO (${gamesPerCell} jogos por célula; teto ${maxWeeks} sem.) ===\n`);
  console.log('Bot           | Dificuldade | Jogos | Vitórias (%) | Med. Sem | Med. Terr | V_Terr | V_Heg | V_Fin | V_Pol | D_Calor | D_Fal | D_Zer | Timeout');
  console.log('-'.repeat(148));

  for (const bot of bots) {
    for (const diff of difficulties) {
      const results: SimMetrics[] = [];
      for (let i = 0; i < gamesPerCell; i += 1) {
        const fId = factions[i % factions.length];
        const res = playOneGame(fId, diff, bot, `SIM-${bot}-${diff}-${i}`);
        results.push(res);
        totalGames += 1;
        if (res.nanDetected) totalNaNs += 1;
        if (res.invalidEventDetected) totalInvalidEvents += 1;
      }

      const counts: Record<string, number> = {
        victory_territories: 0,
        victory_hegemony: 0,
        victory_financial: 0,
        victory_political: 0,
        defeat_heat: 0,
        defeat_bankrupt: 0,
        defeat_wiped: 0,
        timeout: 0,
      };
      results.forEach((r) => {
        counts[r.endReason] = (counts[r.endReason] || 0) + 1;
      });
      const wins = results.filter((r) => r.endReason.startsWith('victory'));
      const winPct = ((wins.length / results.length) * 100).toFixed(1);
      const medWeeks = median(wins.length > 0 ? wins.map((w) => w.weeks) : results.map((r) => r.weeks)).toFixed(0);
      const medTerr = median(results.map((r) => r.territories)).toFixed(0);

      console.log(
        `${bot.padEnd(13)} | ${diff.padEnd(11)} | ${String(results.length).padStart(5)} | ${`${wins.length} (${winPct}%)`.padStart(12)} | ${medWeeks.padStart(8)} | ${medTerr.padStart(9)} | ${String(counts.victory_territories).padStart(6)} | ${String(counts.victory_hegemony).padStart(5)} | ${String(counts.victory_financial).padStart(5)} | ${String(counts.victory_political).padStart(5)} | ${String(counts.defeat_heat).padStart(7)} | ${String(counts.defeat_bankrupt).padStart(5)} | ${String(counts.defeat_wiped).padStart(5)} | ${String(counts.timeout).padStart(7)}`
      );
    }
  }

  console.log('\n=== POR FACÇÃO (Bot Econômico & Expansionista, Veterano, 30 jogos/facção) ===');
  console.log('Facção  | Exp Win% | Eco Win% | Med Sem Vit | Med Terr');
  console.log('-'.repeat(64));
  for (const fId of factions) {
    const expRuns: SimMetrics[] = [];
    const ecoRuns: SimMetrics[] = [];
    for (let i = 0; i < Math.max(20, gamesPerCell); i += 1) {
      expRuns.push(playOneGame(fId, 'veterano', 'expansionista', `F-EXP-${fId}-${i}`));
      ecoRuns.push(playOneGame(fId, 'veterano', 'economico', `F-ECO-${fId}-${i}`));
      totalGames += 2;
    }
    const expWins = expRuns.filter((r) => r.endReason.startsWith('victory'));
    const ecoWins = ecoRuns.filter((r) => r.endReason.startsWith('victory'));
    const allWins = [...expWins, ...ecoWins];
    const medW = median(allWins.length > 0 ? allWins.map((r) => r.weeks) : expRuns.map((r) => r.weeks)).toFixed(0);
    const medT = median([...expRuns, ...ecoRuns].map((r) => r.territories)).toFixed(0);
    console.log(
      `${fId.padEnd(7)} | ${((expWins.length / expRuns.length) * 100).toFixed(1).padStart(7)}% | ${((ecoWins.length / ecoRuns.length) * 100).toFixed(1).padStart(7)}% | ${medW.padStart(11)} | ${medT.padStart(8)}`
    );
  }

  console.log(`\nTotal simulado: ${totalGames} partidas | NaNs/Invariantes quebradas: ${totalNaNs} | Eventos inválidos: ${totalInvalidEvents}`);
  if (totalNaNs > 0 || totalInvalidEvents > 0) {
    process.exitCode = 1;
  }
}

runSimulation();
