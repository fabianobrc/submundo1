import { GameDataState } from '../types/game';
import {
  getPlayerNetWorth,
  getPlayerTerritories,
  VICTORY_FINANCIAL_CLEAN,
  VICTORY_FINANCIAL_NETWORTH,
  VICTORY_FINANCIAL_RESPECT,
  VICTORY_FINANCIAL_TERRITORIES,
  VICTORY_HEGEMONY_NETWORTH,
  VICTORY_HEGEMONY_RESPECT,
  VICTORY_HEGEMONY_TERRITORIES,
  VICTORY_POLITICAL_ALLIES,
  VICTORY_POLITICAL_RESPECT,
  VICTORY_POLITICAL_TERRITORIES,
  VICTORY_TERRITORIES_TARGET,
} from './helpers';

/**
 * Pure end-condition evaluation across 4 distinct victory paths and 3 defeat conditions.
 * Zero storage/record side effects (handled cleanly by React useEffect in App.tsx).
 */
export function evaluateEndConditions(state: GameDataState): GameDataState {
  const ownedCount = getPlayerTerritories(state).length;
  const netWorth = getPlayerNetWorth(state);
  const cleanReserve = state.finance.cleanCash + state.finance.offshoreReserve;
  const allyCount = Object.values(state.rivals).filter(
    (r) => r && r.factionId !== state.playerFaction && !r.eliminated && r.relation === 'Aliado'
  ).length;
  const totalUpgrades = Object.values(state.ownedUpgrades).reduce((s, v) => s + (v || 0), 0);
  const politicalBacked = state.politics.currentGovernor === 'Negociador' || totalUpgrades >= 6;

  let endReason: GameDataState['endReason'] = null;
  if (ownedCount >= VICTORY_TERRITORIES_TARGET) {
    endReason = 'victory_territories';
  } else if (
    ownedCount >= VICTORY_HEGEMONY_TERRITORIES &&
    state.respect >= VICTORY_HEGEMONY_RESPECT &&
    netWorth >= VICTORY_HEGEMONY_NETWORTH
  ) {
    endReason = 'victory_hegemony';
  } else if (
    netWorth >= VICTORY_FINANCIAL_NETWORTH &&
    cleanReserve >= VICTORY_FINANCIAL_CLEAN &&
    state.respect >= VICTORY_FINANCIAL_RESPECT &&
    ownedCount >= VICTORY_FINANCIAL_TERRITORIES
  ) {
    endReason = 'victory_financial';
  } else if (
    state.respect >= VICTORY_POLITICAL_RESPECT &&
    allyCount >= VICTORY_POLITICAL_ALLIES &&
    politicalBacked &&
    ownedCount >= VICTORY_POLITICAL_TERRITORIES
  ) {
    endReason = 'victory_political';
  } else if (state.heat >= 100) {
    endReason = 'defeat_heat';
  } else if (state.cash < -20000) {
    endReason = 'defeat_bankrupt';
  } else if (ownedCount === 0 && state.soldiers <= 0) {
    endReason = 'defeat_wiped';
  }

  if (endReason) {
    return {
      ...state,
      phase: 'GAME_OVER',
      pendingEvent: null,
      weeklySummary: null,
      lastActionResult: null,
      endReason,
    };
  }

  return state;
}
