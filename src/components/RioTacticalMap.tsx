import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Shield,
  Building2,
  Snowflake,
  TrendingUp,
  AlertTriangle,
  MapPin,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  Search,
  Zap,
  UserPlus,
  Check,
  ShieldCheck,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { FACTION_BOSSES } from '../data/bosses';
import {
  FACTIONS,
  SECTOR_STAFF_ORDER,
  SECTOR_STAFF_ROLES,
  TERRITORY_BUSINESSES,
  getFactionMeta,
  isMajorFaction,
} from '../data/gameData';
import {
  BusinessType,
  GameDataState,
  RivalThreat,
  SectorStaffRole,
  Territory,
  TerritoryOwner,
  ThreatRiskLevel,
  ZoneName,
} from '../types/game';
import {
  calculateInvasionOdds,
  evaluateThreatRisk,
  formatBRL,
  getArsenalPower,
  getSectorStaffInfluence,
  getSoldierUnitCost,
  getTotalWeaponsCount,
  getWeaponsBreakdown,
} from '../utils/gameEngine';
import { FactionCrest } from './FactionCrest';

interface RioTacticalMapProps {
  state: GameDataState;
  reducedMotion?: boolean;
  onSelectTerritory: (territoryId: string) => void;
  onInvade: (territoryId: string, soldiersToSend: number) => void;
  onBlitzBorder: (originTerritoryId: string) => void;
  onToggleBusiness: (territoryId: string, businessId: BusinessType) => void;
  onFortify: (territoryId: string) => void;
  onBuildStructure: (territoryId: string) => void;
  onCoolDown: (territoryId: string) => void;
  onQuickRecruit: (qty: number) => void;
  onRecruitSectorStaff: (territoryId: string, role: SectorStaffRole) => void;
  onOpenArsenalTab: () => void;
}

const ZONE_CAMERA: Record<
  'all' | ZoneName,
  { x: number; y: number; w: number; h: number; label: string }
> = {
  all: { x: 0, y: 0, w: 1600, h: 1040, label: 'Cidade Completa' },
  'Zona Oeste': { x: 10, y: 360, w: 620, h: 560, label: 'Zona Oeste' },
  'Baixada Fluminense': { x: 200, y: 20, w: 700, h: 380, label: 'Baixada' },
  'Zona Norte': { x: 520, y: 200, w: 640, h: 440, label: 'Zona Norte' },
  Centro: { x: 900, y: 440, w: 400, h: 300, label: 'Centro' },
  'Zona Sul': { x: 840, y: 650, w: 490, h: 340, label: 'Zona Sul' },
  'Niterói & Leste': { x: 1180, y: 240, w: 420, h: 560, label: 'Niterói & Leste' },
};

const BUSINESS_ORDER: BusinessType[] = [
  'gatonet',
  'transporte',
  'maconha',
  'cocaina',
  'crack',
  'prostituicao',
];

type ListFilter = 'all' | 'mine' | 'fronteira' | 'neutro' | 'rival';

function getOwnerColor(owner: TerritoryOwner): string {
  if (owner === 'neutro') return '#64748B';
  return getFactionMeta(owner).accentHex;
}

function getOwnerLabel(owner: TerritoryOwner): string {
  if (owner === 'neutro') return 'Área Neutra';
  return getFactionMeta(owner).name;
}

interface TerritoryNodeProps {
  territory: Territory;
  color: string;
  isSelected: boolean;
  isNeighborOfSelected: boolean;
  isMine: boolean;
  isMinorOwner: boolean;
  isThreatened: boolean;
  isDefended: boolean;
  isRecentlyCaptured: boolean;
  showAllLabels: boolean;
  zoomLevel: number;
  reducedMotion: boolean;
  onNodeClick: (territoryId: string) => void;
}

const TerritoryNode = React.memo<TerritoryNodeProps>(
  ({
    territory: t,
    color,
    isSelected,
    isNeighborOfSelected,
    isMine,
    isMinorOwner,
    isThreatened,
    isDefended,
    isRecentlyCaptured,
    showAllLabels,
    zoomLevel,
    reducedMotion,
    onNodeClick,
  }) => {
    const baseRadius = isSelected ? 11 : isThreatened ? 9 : isMine ? 7.5 : isMinorOwner ? 5.6 : 6.4;
    const r = Math.max(4, baseRadius / Math.pow(zoomLevel, 0.45));

    return (
      <g
        onClick={(e) => {
          e.stopPropagation();
          onNodeClick(t.id);
        }}
        className="cursor-pointer"
      >
        <circle cx={t.x} cy={t.y} r={Math.max(12, r * 2.1)} fill="transparent" />
        {isRecentlyCaptured && (
          <circle
            cx={t.x}
            cy={t.y}
            r={r * 2.2}
            fill="none"
            stroke="#34D399"
            strokeWidth={Math.max(1.8, 2.6 / zoomLevel)}
          >
            {!reducedMotion && (
              <>
                <animate
                  attributeName="r"
                  values={`${r * 1.4};${r * 3.1};${r * 1.4}`}
                  dur="1.2s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="stroke-opacity"
                  values="0.95;0.2;0.95"
                  dur="1.2s"
                  repeatCount="indefinite"
                />
              </>
            )}
          </circle>
        )}
        {isThreatened && (
          <circle
            cx={t.x}
            cy={t.y}
            r={r * 2.1}
            fill="rgba(244, 63, 94, 0.14)"
            stroke="#F43F5E"
            strokeWidth={Math.max(1.8, 2.8 / zoomLevel)}
          >
            {!reducedMotion && (
              <>
                <animate
                  attributeName="r"
                  values={`${r * 1.5};${r * 2.6};${r * 1.5}`}
                  dur="1.4s"
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="stroke-opacity"
                  values="1;0.35;1"
                  dur="1.4s"
                  repeatCount="indefinite"
                />
              </>
            )}
          </circle>
        )}
        {isDefended && !isThreatened && (
          <circle
            cx={t.x}
            cy={t.y}
            r={r * 1.6}
            fill="none"
            stroke="#10B981"
            strokeWidth={Math.max(1.2, 1.8 / zoomLevel)}
          />
        )}
        {isMinorOwner && !isSelected && !isThreatened && (
          <circle
            cx={t.x}
            cy={t.y}
            r={r * 1.45}
            fill="none"
            stroke={color}
            strokeDasharray="2 2"
            strokeOpacity={0.75}
            strokeWidth={Math.max(0.9, 1.4 / zoomLevel)}
          />
        )}
        {isSelected && (
          <circle
            cx={t.x}
            cy={t.y}
            r={r * 1.9}
            fill="none"
            stroke="#FBBF24"
            strokeWidth={Math.max(1.5, 2.5 / zoomLevel)}
          />
        )}
        <circle
          cx={t.x}
          cy={t.y}
          r={r}
          fill={color}
          fillOpacity={t.owner === 'neutro' ? 0.55 : 0.92}
          stroke={isThreatened ? '#F43F5E' : '#0B0E12'}
          strokeWidth={Math.max(0.8, 1.4 / zoomLevel)}
        />
        {isThreatened && (
          <text
            x={t.x}
            y={t.y - r - 4 / Math.pow(zoomLevel, 0.5)}
            textAnchor="middle"
            fontSize={Math.max(9, 14 / Math.pow(zoomLevel, 0.5))}
            fontWeight="700"
            fill="#FDA4AF"
          >
            ⚠
          </text>
        )}
        {(t.hasStructure || (t.businesses && t.businesses.length > 0)) && (
          <circle cx={t.x} cy={t.y} r={r * 0.4} fill="#FBBF24" />
        )}

        {(showAllLabels || isSelected || isNeighborOfSelected) && (
          <text
            x={t.x}
            y={t.y + r + 11 / Math.pow(zoomLevel, 0.55)}
            textAnchor="middle"
            fontSize={Math.max(7, 13 / Math.pow(zoomLevel, 0.55))}
            fontWeight={isSelected ? '700' : '600'}
            fill={isSelected ? '#FBBF24' : '#E6E1D6'}
            stroke="#0B0E12"
            strokeWidth={Math.max(1.8, 3.2 / zoomLevel)}
            paintOrder="stroke"
          >
            {t.name}
          </text>
        )}
      </g>
    );
  }
);

export const RioTacticalMap: React.FC<RioTacticalMapProps> = ({
  state,
  reducedMotion = false,
  onSelectTerritory,
  onInvade,
  onBlitzBorder,
  onToggleBusiness,
  onFortify,
  onBuildStructure,
  onCoolDown,
  onQuickRecruit,
  onRecruitSectorStaff,
  onOpenArsenalTab,
}) => {
  const [viewBox, setViewBox] = useState({ x: 0, y: 0, w: 1600, h: 1040 });
  const [activeZoneCam, setActiveZoneCam] = useState<'all' | ZoneName>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [listFilter, setListFilter] = useState<ListFilter>('fronteira');
  const [zoneListFilter, setZoneListFilter] = useState<'all' | ZoneName>('all');
  const [attackFeedback, setAttackFeedback] = useState<string | null>(null);
  const [combatShake, setCombatShake] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [soldiersToSend, setSoldiersToSend] = useState<number>(() =>
    Math.min(state.soldiers, Math.max(4, Math.ceil(state.soldiers * 0.6)))
  );

  useEffect(() => {
    setSoldiersToSend((prev) => {
      if (state.soldiers <= 0) return 0;
      if (state.soldiers < 3) return state.soldiers;
      return Math.max(3, Math.min(prev, state.soldiers));
    });
  }, [state.soldiers]);

  useEffect(() => {
    setAttackFeedback(null);
  }, [state.selectedTerritoryId, state.soldiers, state.cash, state.actionsRemaining]);

  const dragRef = useRef<{
    active: boolean;
    didDrag: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    didDrag: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const pinchRef = useRef<{
    active: boolean;
    initialDist: number;
    initialW: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    initialDist: 0,
    initialW: 1600,
    origX: 0,
    origY: 0,
  });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const plannerRef = useRef<HTMLDivElement | null>(null);
  const dossierRef = useRef<HTMLDivElement | null>(null);

  const selectedTerritory: Territory =
    state.territories.find((t) => t.id === state.selectedTerritoryId) || state.territories[0];

  const isPlayerOwned = selectedTerritory.owner === state.playerFaction;
  const playerFactionCfg = FACTIONS[state.playerFaction];
  const invasionInfo = !isPlayerOwned
    ? calculateInvasionOdds(state, selectedTerritory, soldiersToSend)
    : null;
  const recruitUnitCost = getSoldierUnitCost(state.playerFaction);
  const totalWeapons = getTotalWeaponsCount(state);
  const arsenalPower = getArsenalPower(state);
  const weaponsBreakdown = getWeaponsBreakdown(state);
  const staffInf = getSectorStaffInfluence(selectedTerritory);

  const zoomLevel = 1600 / viewBox.w;
  const showAllLabels = zoomLevel >= 2.2;

  const selectedNeighborSet = useMemo(
    () => new Set(selectedTerritory.neighbors),
    [selectedTerritory.neighbors]
  );

  const edges = useMemo(() => {
    const out: Array<{ from: Territory; to: Territory; key: string }> = [];
    const seen = new Set<string>();
    const mapById = new Map<string, Territory>();
    state.territories.forEach((t) => mapById.set(t.id, t));

    state.territories.forEach((t) => {
      t.neighbors.forEach((nId) => {
        const pairKey = t.id < nId ? `${t.id}--${nId}` : `${nId}--${t.id}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          const target = mapById.get(nId);
          if (target) out.push({ from: t, to: target, key: pairKey });
        }
      });
    });
    return out;
  }, [state.territories]);

  const attackableNeighbors = useMemo(() => {
    if (!isPlayerOwned) return [];
    return selectedTerritory.neighbors
      .map((nId) => state.territories.find((t) => t.id === nId))
      .filter((t): t is Territory => Boolean(t && t.owner !== state.playerFaction))
      .slice(0, 3);
  }, [isPlayerOwned, selectedTerritory, state.territories]);

  const blitzCost = useMemo(() => {
    if (attackableNeighbors.length === 0) return 0;
    const perTarget = Math.max(3, Math.floor(state.soldiers / attackableNeighbors.length));
    return attackableNeighbors.reduce(
      (acc, t) => acc + calculateInvasionOdds(state, t, perTarget).cost,
      0
    );
  }, [attackableNeighbors, state]);

  const playerCount = state.territories.filter((t) => t.owner === state.playerFaction).length;
  const neutralCount = state.territories.filter((t) => t.owner === 'neutro').length;
  const minorRivalCount = state.territories.filter(
    (t) => t.owner !== 'neutro' && t.owner !== state.playerFaction && !isMajorFaction(t.owner)
  ).length;
  const majorRivalCount = state.territories.length - playerCount - neutralCount - minorRivalCount;

  const playerOwnedIds = useMemo(
    () =>
      new Set(
        state.territories.filter((t) => t.owner === state.playerFaction).map((t) => t.id)
      ),
    [state.territories, state.playerFaction]
  );

  const bestAttackableTarget = useMemo(() => {
    if (attackableNeighbors.length > 0) return attackableNeighbors[0];
    return (
      state.territories.find(
        (t) => t.owner !== state.playerFaction && t.neighbors.some((nId) => playerOwnedIds.has(nId))
      ) ||
      state.territories.find((t) => t.owner !== state.playerFaction) ||
      null
    );
  }, [attackableNeighbors, state.territories, state.playerFaction, playerOwnedIds]);

  const threatList = useMemo(() => {
    return (state.pendingThreats || []).map((th) => ({
      threat: th,
      evalInfo: evaluateThreatRisk(state, th),
    }));
  }, [state]);

  const threatByTerritoryId = useMemo(() => {
    const map = new Map<
      string,
      {
        threat: RivalThreat;
        evalInfo: ReturnType<typeof evaluateThreatRisk>;
      }
    >();
    threatList.forEach((item) => {
      map.set(item.threat.targetTerritoryId, item);
    });
    return map;
  }, [threatList]);

  const selectedThreat = threatByTerritoryId.get(selectedTerritory.id);

  const filteredTerritories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.territories.filter((t) => {
      if (zoneListFilter !== 'all' && t.zone !== zoneListFilter) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.zone.toLowerCase().includes(q))
        return false;
      if (listFilter === 'mine') return t.owner === state.playerFaction;
      if (listFilter === 'neutro') return t.owner === 'neutro';
      if (listFilter === 'rival') return t.owner !== 'neutro' && t.owner !== state.playerFaction;
      if (listFilter === 'fronteira') {
        return (
          t.owner !== state.playerFaction &&
          t.neighbors.some((nId) => playerOwnedIds.has(nId))
        );
      }
      return true;
    });
  }, [state.territories, state.playerFaction, searchQuery, listFilter, zoneListFilter, playerOwnedIds]);

  const focusZone = (zone: 'all' | ZoneName) => {
    setActiveZoneCam(zone);
    const cam = ZONE_CAMERA[zone];
    setViewBox({ x: cam.x, y: cam.y, w: cam.w, h: cam.h });
  };

  const centerOnTerritory = (t: Territory) => {
    onSelectTerritory(t.id);
    const targetW = Math.min(viewBox.w, 640);
    const targetH = (targetW * 1040) / 1600;
    setViewBox({
      x: Math.max(0, Math.min(1600 - targetW, t.x - targetW / 2)),
      y: Math.max(0, Math.min(1040 - targetH, t.y - targetH / 2)),
      w: targetW,
      h: targetH,
    });
  };

  const applyZoom = (factor: number) => {
    setViewBox((prev) => {
      const nextW = Math.max(260, Math.min(1600, prev.w * factor));
      const nextH = (nextW * 1040) / 1600;
      const cx = prev.x + prev.w / 2;
      const cy = prev.y + prev.h / 2;
      return {
        x: Math.max(0, Math.min(1600 - nextW, cx - nextW / 2)),
        y: Math.max(0, Math.min(1040 - nextH, cy - nextH / 2)),
        w: nextW,
        h: nextH,
      };
    });
  };

  const handleMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = {
      active: true,
      didDrag: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: viewBox.x,
      origY: viewBox.y,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!dragRef.current.active || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dxPx = e.clientX - dragRef.current.startX;
    const dyPx = e.clientY - dragRef.current.startY;
    if (!dragRef.current.didDrag && Math.hypot(dxPx, dyPx) < 6) {
      return;
    }
    dragRef.current.didDrag = true;
    const scaleX = viewBox.w / rect.width;
    const scaleY = viewBox.h / rect.height;

    setViewBox((prev) => ({
      ...prev,
      x: Math.max(0, Math.min(1600 - prev.w, dragRef.current.origX - dxPx * scaleX)),
      y: Math.max(0, Math.min(1040 - prev.h, dragRef.current.origY - dyPx * scaleY)),
    }));
  };

  const stopDrag = () => {
    dragRef.current.active = false;
  };

  const handleTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      pinchRef.current.active = false;
      dragRef.current = {
        active: true,
        didDrag: false,
        startX: t.clientX,
        startY: t.clientY,
        origX: viewBox.x,
        origY: viewBox.y,
      };
    } else if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      dragRef.current.active = false;
      pinchRef.current = {
        active: true,
        initialDist: Math.max(10, dist),
        initialW: viewBox.w,
        origX: viewBox.x,
        origY: viewBox.y,
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();

    if (e.touches.length === 1 && dragRef.current.active) {
      const t = e.touches[0];
      const dxPx = t.clientX - dragRef.current.startX;
      const dyPx = t.clientY - dragRef.current.startY;
      if (!dragRef.current.didDrag && Math.hypot(dxPx, dyPx) < 10) {
        return;
      }
      dragRef.current.didDrag = true;
      const scaleX = viewBox.w / Math.max(1, rect.width);
      const scaleY = viewBox.h / Math.max(1, rect.height);
      setViewBox((prev) => ({
        ...prev,
        x: Math.max(0, Math.min(1600 - prev.w, dragRef.current.origX - dxPx * scaleX)),
        y: Math.max(0, Math.min(1040 - prev.h, dragRef.current.origY - dyPx * scaleY)),
      }));
    } else if (e.touches.length === 2 && pinchRef.current.active) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const scale = pinchRef.current.initialDist / Math.max(10, dist);
      const nextW = Math.max(260, Math.min(1600, pinchRef.current.initialW * scale));
      const nextH = (nextW * 1040) / 1600;
      const cx = pinchRef.current.origX + pinchRef.current.initialW / 2;
      const cy = pinchRef.current.origY + ((pinchRef.current.initialW * 1040) / 1600) / 2;
      dragRef.current.didDrag = true;
      setViewBox({
        x: Math.max(0, Math.min(1600 - nextW, cx - nextW / 2)),
        y: Math.max(0, Math.min(1040 - nextH, cy - nextH / 2)),
        w: nextW,
        h: nextH,
      });
    }
  };

  const handleTouchEnd = () => {
    dragRef.current.active = false;
    pinchRef.current.active = false;
  };

  const handleNodeClick = React.useCallback(
    (territoryId: string) => {
      if (dragRef.current.didDrag) return;
      onSelectTerritory(territoryId);
    },
    [onSelectTerritory]
  );

  const triggerCombatShake = () => {
    if (reducedMotion) return;
    setCombatShake(true);
    window.setTimeout(() => setCombatShake(false), 380);
  };

  const jumpToAttackTarget = (target: Territory) => {
    centerOnTerritory(target);
    setTimeout(() => {
      plannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const attackBlockReason = !isPlayerOwned && invasionInfo
    ? state.actionsRemaining <= 0
      ? 'Sem ações nesta semana — clique em "Avançar Semana" lá em cima.'
      : state.soldiers < 3
      ? 'Você precisa de pelo menos 3 soldados para atacar. Recrute abaixo.'
      : state.cash < invasionInfo.cost
      ? `Caixa insuficiente (custa ${formatBRL(invasionInfo.cost)}).`
      : null
    : null;

  return (
    <div data-tour-id="tactical-map" className="flex flex-col gap-4">
      {/* Rival Mobilization & Coalition Alert Banner on Map */}
      {(threatList.length > 0 || state.coalition?.active) && (
        <div className="bg-rose-950/35 border border-rose-500/45 rounded-xl p-4 space-y-2.5">
          {state.coalition?.active && (
            <div className="text-xs font-semibold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                Coalizão Ativa ({state.coalition.weeksRemaining} sem.):{' '}
                {state.coalition.memberIds.map((id) => getFactionMeta(id).name).join(', ')} coordenam ataques contra você.
              </span>
            </div>
          )}
          {threatList.map(({ threat, evalInfo }) => {
            const targetTerr = state.territories.find((t) => t.id === threat.targetTerritoryId);
            const boss = FACTION_BOSSES[threat.attackerFactionId];
            const meta = getFactionMeta(threat.attackerFactionId);
            const rivalObj = state.rivals[threat.attackerFactionId];
            const bossName = rivalObj?.bossName || boss.name;
            const bossNick = rivalObj?.bossNickname || boss.nickname;
            const riskColor: Record<ThreatRiskLevel, string> = {
              Baixo: 'text-emerald-400',
              Médio: 'text-amber-400',
              Alto: 'text-orange-400',
              Crítico: 'text-rose-400',
            };
            return (
              <div
                key={threat.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0E131A]/80 border border-rose-500/30 rounded-lg px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <FactionCrest
                    factionId={threat.attackerFactionId}
                    alt={bossName}
                    className="w-11 h-11 rounded-lg border border-rose-500/40 shrink-0"
                  />
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-rose-200">
                      ⚠️ A {meta.name} ({bossNick}) está mobilizando soldados perto de {evalInfo.targetName}.
                    </div>
                    {threat.bossQuote && (
                      <div className="text-[11px] italic text-rose-100/85">
                        “{threat.bossQuote}”
                      </div>
                    )}
                    <div className="text-[11px] text-[#C8C3B8] font-mono-tabular">
                      {evalInfo.attackerName} · Risco:{' '}
                      <strong className={riskColor[evalInfo.riskLevel]}>{evalInfo.riskLevel}</strong> ·
                      Força rival {evalInfo.attackPower} vs Defesa {evalInfo.defensePower} ·{' '}
                      {threat.reason}
                    </div>
                  </div>
                </div>
                {targetTerr && (
                  <button
                    type="button"
                    onClick={() => centerOnTerritory(targetTerr)}
                    className="px-3 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-100 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Ir para Defesa
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Pan & Zoom 309-Territory SVG Map */}
      <div
        className={`bg-[#131820] border border-white/10 rounded-xl overflow-hidden ${
          combatShake && !reducedMotion ? 'animate-combat-shake' : ''
        }`}
      >
        <div className="px-5 py-3.5 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-[#F4F1EA]">
              Mapa Tático · 309 Territórios do Rio
            </h2>
            <p className="text-xs text-[#9BA3B0]">
              Clique em um ponto para escolher negócios da sua área ou enviar soldados para invadir
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#C8C3B8] font-mono-tabular">
            <span className="flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block"
                style={{ backgroundColor: playerFactionCfg.accentHex }}
              />
              Você: {playerCount}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs inline-block bg-slate-500" />
              Neutros: {neutralCount}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs inline-block bg-zinc-300" />
              Grandes: {majorRivalCount}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block border border-dashed border-amber-300 bg-teal-400/70" />
              Menores: {minorRivalCount}
            </span>
          </div>
        </div>

        <div className="px-4 py-2 border-b border-white/6 bg-[#0E131A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1">
            {(Object.keys(ZONE_CAMERA) as Array<'all' | ZoneName>).map((zKey) => {
              const active = activeZoneCam === zKey;
              return (
                <button
                  key={zKey}
                  type="button"
                  onClick={() => focusZone(zKey)}
                  className={`px-2.5 py-1.5 min-h-9 sm:min-h-0 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-[#0B0E12]'
                      : 'text-[#9BA3B0] hover:text-[#F4F1EA] hover:bg-white/5'
                  }`}
                >
                  {ZONE_CAMERA[zKey].label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {bestAttackableTarget && (
              <button
                type="button"
                onClick={() => {
                  if (!isPlayerOwned) {
                    plannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                  } else {
                    jumpToAttackTarget(bestAttackableTarget);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                title="Selecionar alvo e abrir ataque"
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>{isPlayerOwned ? 'Atacar Alvo' : 'Ir para Ataque'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => applyZoom(0.72)}
              title="Aproximar mapa"
              aria-label="Aproximar mapa"
              className="p-1.5 rounded-md bg-[#161D27] hover:bg-[#1E2735] border border-white/10 text-[#C8C3B8] cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => applyZoom(1.35)}
              title="Afastar mapa"
              aria-label="Afastar mapa"
              className="p-1.5 rounded-md bg-[#161D27] hover:bg-[#1E2735] border border-white/10 text-[#C8C3B8] cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => focusZone('all')}
              title="Visão geral"
              aria-label="Visão geral"
              className="p-1.5 rounded-md bg-[#161D27] hover:bg-[#1E2735] border border-white/10 text-[#C8C3B8] cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="relative bg-[#0B1118] p-2">
          <svg
            ref={svgRef}
            viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={stopDrag}
            onMouseLeave={stopDrag}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            className="w-full h-[320px] sm:h-[400px] touch-none select-none cursor-grab active:cursor-grabbing"
            role="img"
            aria-label="Mapa estratégico interativo de 309 territórios do Rio de Janeiro"
          >
            <defs>
              <radialGradient id="oceanGlow309" cx="62%" cy="82%" r="75%">
                <stop offset="0%" stopColor="#12263A" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#080D13" stopOpacity="1" />
              </radialGradient>
              <pattern id="mapGrid309" width="60" height="60" patternUnits="userSpaceOnUse">
                <path
                  d="M 60 0 L 0 0 0 60"
                  fill="none"
                  stroke="rgba(255,255,255,0.03)"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            <rect width="1600" height="1040" fill="url(#oceanGlow309)" />
            <rect width="1600" height="1040" fill="url(#mapGrid309)" />

            <path
              d="M 35 640 Q 45 430 190 360 Q 250 180 420 80 Q 670 35 890 120 Q 1080 180 1180 340 Q 1230 430 1215 585 Q 1225 710 1265 820 Q 1180 940 940 945 Q 720 905 490 895 Q 240 890 85 785 Z"
              fill="#121A24"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="2"
            />
            <path
              d="M 1245 240 Q 1410 210 1555 290 L 1565 785 Q 1420 830 1275 745 Q 1245 640 1260 500 Q 1240 370 1245 240 Z"
              fill="#121A24"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="2"
            />

            <text
              x="1228"
              y="475"
              textAnchor="middle"
              fill="rgba(56,189,248,0.28)"
              fontSize="16"
              fontWeight="600"
              transform="rotate(-75 1228 475)"
            >
              Baía de Guanabara
            </text>

            <text x="290" y="395" textAnchor="middle" fill="rgba(244,241,234,0.18)" fontSize="22" fontWeight="700">
              ZONA OESTE (72)
            </text>
            <text x="550" y="75" textAnchor="middle" fill="rgba(244,241,234,0.18)" fontSize="22" fontWeight="700">
              BAIXADA FLUMINENSE (48)
            </text>
            <text x="830" y="230" textAnchor="middle" fill="rgba(244,241,234,0.18)" fontSize="22" fontWeight="700">
              ZONA NORTE (85)
            </text>
            <text x="1090" y="485" textAnchor="middle" fill="rgba(244,241,234,0.2)" fontSize="18" fontWeight="700">
              CENTRO (30)
            </text>
            <text x="1080" y="960" textAnchor="middle" fill="rgba(244,241,234,0.18)" fontSize="20" fontWeight="700">
              ZONA SUL (36)
            </text>
            <text x="1390" y="245" textAnchor="middle" fill="rgba(244,241,234,0.18)" fontSize="20" fontWeight="700">
              NITERÓI & LESTE (38)
            </text>

            {edges.map(({ from, to, key }) => {
              const connectsSelected =
                from.id === selectedTerritory.id || to.id === selectedTerritory.id;
              return (
                <line
                  key={key}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={connectsSelected ? '#FBBF24' : 'rgba(255,255,255,0.07)'}
                  strokeWidth={connectsSelected ? Math.max(1.8, 3 / zoomLevel) : 0.9}
                />
              );
            })}

            {state.territories.map((t) => {
              const color = getOwnerColor(t.owner);
              const isSelected = t.id === selectedTerritory.id;
              const isNeighborOfSelected = selectedNeighborSet.has(t.id);
              const isMine = t.owner === state.playerFaction;
              const isMinorOwner =
                t.owner !== 'neutro' && t.owner !== state.playerFaction && !isMajorFaction(t.owner);
              const isThreatened = threatByTerritoryId.has(t.id);
              const isDefended = isMine && t.defendedWeek === state.week;
              const isRecentlyCaptured = state.lastCapturedTerritoryId === t.id;

              return (
                <TerritoryNode
                  key={t.id}
                  territory={t}
                  color={color}
                  isSelected={isSelected}
                  isNeighborOfSelected={isNeighborOfSelected}
                  isMine={isMine}
                  isMinorOwner={isMinorOwner}
                  isThreatened={isThreatened}
                  isDefended={isDefended}
                  isRecentlyCaptured={isRecentlyCaptured}
                  showAllLabels={showAllLabels}
                  zoomLevel={zoomLevel}
                  reducedMotion={reducedMotion}
                  onNodeClick={handleNodeClick}
                />
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected Territory Dossier & Clear Action Zone */}
      <div ref={dossierRef} className="scroll-mt-36 lg:scroll-mt-32 bg-[#131820] border border-white/10 rounded-xl p-4 sm:p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 max-w-xl">
            {selectedTerritory.owner !== 'neutro' && (
              <FactionCrest
                factionId={selectedTerritory.owner}
                alt={getOwnerLabel(selectedTerritory.owner)}
                className="w-12 h-12 rounded-lg border border-white/15 shrink-0 mt-0.5"
              />
            )}
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: getOwnerColor(selectedTerritory.owner) }}
                >
                  {getOwnerLabel(selectedTerritory.owner)}
                  {selectedTerritory.owner !== 'neutro' && selectedTerritory.owner !== state.playerFaction
                    ? ` (${isMajorFaction(selectedTerritory.owner) ? 'Grande' : 'Menor'}) · Chefe: ${
                        state.rivals[selectedTerritory.owner]?.bossNickname ||
                        FACTION_BOSSES[selectedTerritory.owner].nickname
                      }`
                    : ''}
                </span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="text-[#9BA3B0]">{selectedTerritory.zone}</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="text-[#C8C3B8]">{selectedTerritory.strategicBonus}</span>
              </div>

              <h3 className="font-display text-2xl font-bold text-[#F4F1EA] flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-400 shrink-0" />
                {selectedTerritory.name}
              </h3>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">
                {selectedTerritory.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="bg-[#0D1219] border border-white/6 rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5">
              <div className="text-[11px] text-[#9BA3B0]">Renda Base</div>
              <div className="font-mono-tabular text-xs sm:text-sm font-semibold text-emerald-400 mt-0.5">
                {formatBRL(selectedTerritory.baseIncome)}/sem
              </div>
              {isPlayerOwned && staffInf.contador > 0 && (
                <div className="text-[10px] font-mono-tabular text-emerald-300 mt-0.5">
                  +{Math.round((staffInf.baseIncomeMult - 1) * 100)}% Contador
                </div>
              )}
            </div>
            <div className="bg-[#0D1219] border border-white/6 rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5">
              <div className="text-[11px] text-[#9BA3B0]">Defesa</div>
              <div className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#F4F1EA] mt-0.5">
                {selectedTerritory.defense +
                  (selectedTerritory.hasStructure ? 3 : 0) +
                  (isPlayerOwned ? staffInf.defenseBonus : 0)}{' '}
                pts
              </div>
              {isPlayerOwned && staffInf.defenseBonus > 0 && (
                <div className="text-[10px] font-mono-tabular text-sky-300 mt-0.5">
                  +{staffInf.defenseBonus} equipe
                </div>
              )}
            </div>
            <div className="bg-[#0D1219] border border-white/6 rounded-lg px-2.5 sm:px-3.5 py-2 sm:py-2.5">
              <div className="text-[11px] text-[#9BA3B0]">Calor Local</div>
              <div className="font-mono-tabular text-xs sm:text-sm font-semibold text-amber-400 mt-0.5">
                {selectedTerritory.localHeat}%
              </div>
              {isPlayerOwned && staffInf.localHeatCooling > 0 && (
                <div className="text-[10px] font-mono-tabular text-cyan-300 mt-0.5">
                  -{staffInf.localHeatCooling}%/sem Fogueteiro
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Barra de Efetivo & Arsenal do Jogador */}
        <div className="bg-[#0D1219] border border-white/8 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono-tabular text-[#F4F1EA]">
            <span className="text-[#9BA3B0]">Seu Efetivo:</span>{' '}
            <strong className="text-sky-300">{state.soldiers} soldados</strong>{' '}
            <span className="text-white/25">·</span>{' '}
            <strong className="text-amber-300">{totalWeapons} armas</strong>{' '}
            <span className="text-[#9BA3B0]">(+{arsenalPower} pts arsenal)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {weaponsBreakdown.length > 0 && (
              <span className="font-mono-tabular text-[11px] text-[#9BA3B0]">
                {weaponsBreakdown.map((w) => `${w.shortName}: ${w.qty}`).join(' · ')}
              </span>
            )}
            <button
              type="button"
              disabled={state.cash < recruitUnitCost * 10}
              onClick={() => onQuickRecruit(10)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/35 text-sky-300 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="w-3 h-3" />
              <span>+10 Soldados ({formatBRL(recruitUnitCost * 10)})</span>
            </button>
          </div>
        </div>

        {selectedThreat && (
          <div className="bg-rose-950/35 border border-rose-500/50 rounded-lg p-3.5 flex items-start gap-3">
            <FactionCrest
              factionId={selectedThreat.threat.attackerFactionId}
              alt={FACTION_BOSSES[selectedThreat.threat.attackerFactionId].name}
              className="w-12 h-12 rounded-lg border border-rose-500/45 shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold text-rose-200">
                ⚠️ A {getFactionMeta(selectedThreat.threat.attackerFactionId).name} (
                {state.rivals[selectedThreat.threat.attackerFactionId]?.bossNickname ||
                  FACTION_BOSSES[selectedThreat.threat.attackerFactionId].nickname}
                ) está mobilizando soldados perto de {selectedTerritory.name}.
              </div>
              {selectedThreat.threat.bossQuote && (
                <div className="text-xs italic text-rose-100/90">
                  “{selectedThreat.threat.bossQuote}”
                </div>
              )}
              <div className="text-xs text-[#D4CFC4] font-mono-tabular">
                Risco Estimado: <strong>{selectedThreat.evalInfo.riskLevel}</strong> (
                {selectedThreat.evalInfo.winProb}% de chance de queda) · Defesa{' '}
                {selectedThreat.evalInfo.defensePower} vs Ataque{' '}
                {selectedThreat.evalInfo.attackPower}. Reforce, construa base, recrute ou apazigue o rival antes de avançar a semana!
              </div>
            </div>
          </div>
        )}

        {isPlayerOwned && selectedTerritory.defendedWeek === state.week && (
          <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg px-3.5 py-2 flex items-center gap-2 text-xs text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              Setor marcado como <strong>Defendido</strong> nesta semana (+2.5 pts de bônus defensivo e contra-ataque aberto contra o agressor).
            </span>
          </div>
        )}

        {isPlayerOwned ? (
          <div className="space-y-5 pt-4 border-t border-white/8">
            {/* Atacar a partir deste Setor */}
            <div className="bg-[#0E131A] border border-amber-500/30 rounded-lg p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-amber-400 flex items-center gap-1.5">
                    <Crosshair className="w-4 h-4" />
                    <span>Atacar Alvos Vizinhos</span>
                  </h4>
                  <p className="text-[11px] text-[#9BA3B0]">
                    Escolha um setor vizinho abaixo para abrir o ataque imediatamente.
                  </p>
                </div>
                {bestAttackableTarget && (
                  <button
                    type="button"
                    onClick={() => jumpToAttackTarget(bestAttackableTarget)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Atacar ({bestAttackableTarget.name})</span>
                  </button>
                )}
              </div>

              {attackableNeighbors.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {attackableNeighbors.map((neighbor) => {
                    const previewOdds = calculateInvasionOdds(state, neighbor, soldiersToSend);
                    return (
                      <div
                        key={neighbor.id}
                        className="bg-[#141A24] border border-white/8 rounded-lg p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F4F1EA] truncate">
                            {neighbor.name}
                          </div>
                          <div className="text-[11px] text-[#9BA3B0] font-mono-tabular truncate">
                            {getOwnerLabel(neighbor.owner)} · Def {previewOdds.effectiveDefense} ·{' '}
                            <span
                              className={
                                previewOdds.winChance >= 60
                                  ? 'text-emerald-400'
                                  : previewOdds.winChance >= 45
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }
                            >
                              {previewOdds.winChance}%
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => jumpToAttackTarget(neighbor)}
                          className="px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Atacar
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-xs text-[#9BA3B0]">
                  Todos os vizinhos imediatos já pertencem a você. Clique em{' '}
                  <strong className="text-amber-300">Atacar</strong> acima para saltar direto para a fronteira.
                </div>
              )}
            </div>

            {/* Recrutar Especialistas para o Setor */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1EA]">
                  Equipe do Setor — Recrutar Especialistas
                </h4>
                <span className="text-xs text-[#9BA3B0]">
                  Cada função influencia diretamente {selectedTerritory.name} (0 ações)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SECTOR_STAFF_ORDER.map((role) => {
                  const cfg = SECTOR_STAFF_ROLES[role];
                  const count = selectedTerritory.staff?.[role] || 0;
                  const maxed = count >= cfg.maxPerSector;
                  const canHire = !maxed && state.cash >= cfg.cost;

                  return (
                    <div
                      key={role}
                      className={`p-3 rounded-lg border space-y-2 ${
                        count > 0
                          ? 'bg-[#121B27] border-sky-500/40'
                          : 'bg-[#0E131A] border-white/8'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#F4F1EA]">
                            {cfg.name}{' '}
                            <span className="font-mono-tabular text-[11px] text-amber-400">
                              ({count}/{cfg.maxPerSector})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9BA3B0] mt-0.5 leading-snug">
                            {cfg.shortDesc}
                          </div>
                        </div>
                      </div>

                      <div className="text-[11px] text-emerald-300 font-medium leading-snug">
                        Influência: {cfg.influenceDetail}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/6">
                        <span className="font-mono-tabular text-[11px] text-[#9BA3B0]">
                          Folha: {formatBRL(cfg.weeklyUpkeep)}/sem
                        </span>
                        <button
                          type="button"
                          disabled={!canHire}
                          onClick={() => onRecruitSectorStaff(selectedTerritory.id, role)}
                          className="px-3 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          {maxed ? 'Lotado' : `Recrutar (${formatBRL(cfg.cost)})`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Negócios da Área Dominada */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#F4F1EA]">
                  Negócios desta Área (clique para ativar ou pausar)
                </h4>
                <span className="text-xs text-[#9BA3B0]">
                  Ativação imediata · Sem limite de ações semanais
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {BUSINESS_ORDER.map((bizId) => {
                  const cfg = TERRITORY_BUSINESSES[bizId];
                  const active = (selectedTerritory.businesses || []).includes(bizId);
                  const canAfford = state.cash >= cfg.installCost;
                  const stockQty = cfg.requiresDrug ? state.drugStock[cfg.requiresDrug] : null;
                  const hasStock =
                    cfg.requiresDrug && cfg.drugKgPerWeek
                      ? (stockQty ?? 0) >= cfg.drugKgPerWeek
                      : true;

                  return (
                    <button
                      key={bizId}
                      type="button"
                      disabled={!active && !canAfford}
                      onClick={() => onToggleBusiness(selectedTerritory.id, bizId)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer disabled:opacity-45 disabled:pointer-events-none ${
                        active
                          ? 'bg-emerald-950/35 border-emerald-500/60'
                          : 'bg-[#0E131A] border-white/8 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#F4F1EA]">{cfg.name}</span>
                        {active ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <Check className="w-3 h-3" /> Ativo
                          </span>
                        ) : (
                          <span className="font-mono-tabular text-[11px] font-semibold text-amber-400">
                            {formatBRL(cfg.installCost)}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#9BA3B0] mt-1 leading-snug">
                        {cfg.shortDesc}
                      </p>

                      <div className="mt-2 pt-1.5 border-t border-white/6 flex items-center justify-between text-[11px] font-mono-tabular">
                        <span className="text-emerald-400">
                          +
                          {formatBRL(
                            cfg.boostedProfit && hasStock
                              ? cfg.boostedProfit
                              : cfg.baseWeeklyProfit
                          )}
                          /sem
                        </span>
                        {cfg.requiresDrug && (
                          <span className={hasStock ? 'text-[#C8C3B8]' : 'text-rose-400'}>
                            {cfg.drugKgPerWeek}kg/sem ({hasStock ? 'abastecido' : 'sem estoque'})
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Ações Táticas de Setor Próprio */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/6">
              {attackableNeighbors.length > 0 && (
                <button
                  type="button"
                  disabled={
                    state.actionsRemaining <= 0 ||
                    state.cash < blitzCost ||
                    state.soldiers < 6
                  }
                  onClick={() => {
                    triggerCombatShake();
                    onBlitzBorder(selectedTerritory.id);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 sm:min-h-0 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-xs font-bold transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>
                    Avanço Coordenado ({attackableNeighbors.length} vizinhos ·{' '}
                    {formatBRL(blitzCost)})
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={state.actionsRemaining <= 0 || state.cash < 1600}
                onClick={() => onFortify(selectedTerritory.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1B2330] hover:bg-[#232D3D] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4 text-sky-400" />
                <span>Reforçar (+4 Def)</span>
                <span className="font-mono-tabular text-[#9BA3B0]">R$ 1.600</span>
              </button>

              <button
                type="button"
                disabled={
                  state.actionsRemaining <= 0 ||
                  selectedTerritory.hasStructure ||
                  state.cash < 3200
                }
                onClick={() => onBuildStructure(selectedTerritory.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1B2330] hover:bg-[#232D3D] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-amber-400" />
                <span>
                  {selectedTerritory.hasStructure
                    ? 'Base Instalada'
                    : playerFactionCfg.structureName}
                </span>
                {!selectedTerritory.hasStructure && (
                  <span className="font-mono-tabular text-[#9BA3B0]">R$ 3.200</span>
                )}
              </button>

              <button
                type="button"
                disabled={state.actionsRemaining <= 0 || state.cash < 2000}
                onClick={() => onCoolDown(selectedTerritory.id)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1B2330] hover:bg-[#232D3D] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer"
              >
                <Snowflake className="w-4 h-4 text-cyan-300" />
                <span>Esfriar Área (-11%)</span>
                <span className="font-mono-tabular text-[#9BA3B0]">R$ 2.000</span>
              </button>
            </div>
          </div>
        ) : (
          /* Planejador Claro de Ataque com Tropas */
          invasionInfo && (
            <div ref={plannerRef} className="scroll-mt-36 lg:scroll-mt-32 pt-4 border-t border-white/8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#F4F1EA]">
                    Planejador de Invasão — {selectedTerritory.name}
                  </h4>
                  <div className="text-[11px] font-mono-tabular text-[#9BA3B0]">
                    Disponível: <strong className="text-sky-300">{state.soldiers} soldados</strong> ·{' '}
                    <strong className="text-amber-300">{totalWeapons} armas</strong> (+{arsenalPower} pts)
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[5, 15, 50].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      disabled={state.cash < recruitUnitCost * qty}
                      onClick={() => onQuickRecruit(qty)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/35 text-sky-300 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>+{qty} ({formatBRL(recruitUnitCost * qty)})</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onOpenArsenalTab}
                    className="px-3 py-1.5 rounded-md bg-[#1B2330] hover:bg-[#232D3D] border border-white/10 text-xs font-semibold text-amber-300 whitespace-nowrap cursor-pointer"
                  >
                    Comprar Armas
                  </button>
                </div>
              </div>

              <div className="bg-[#0E131A] border border-white/8 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-[#C8C3B8]">
                    Tropas enviadas:{' '}
                    <strong className="font-mono-tabular text-amber-400 text-sm">
                      {invasionInfo.soldiersUsed} / {state.soldiers} soldados
                    </strong>
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {[4, 10, Math.ceil(state.soldiers * 0.5), state.soldiers]
                      .filter((v, i, arr) => v >= 3 && v <= state.soldiers && arr.indexOf(v) === i)
                      .map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setSoldiersToSend(preset)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono-tabular font-semibold cursor-pointer ${
                            invasionInfo.soldiersUsed === preset
                              ? 'bg-amber-500 text-[#0B0E12]'
                              : 'bg-[#171F2B] text-[#C8C3B8] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {preset === state.soldiers ? `Todos (${preset})` : preset}
                        </button>
                      ))}
                  </div>
                </div>

                <input
                  type="range"
                  min={Math.min(3, state.soldiers)}
                  max={Math.max(3, state.soldiers)}
                  value={invasionInfo.soldiersUsed}
                  disabled={state.soldiers < 3}
                  onChange={(e) => setSoldiersToSend(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                  aria-label="Quantidade de soldados para o ataque"
                />

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-[#C8C3B8]">
                        Força do Ataque (c/ Armas):{' '}
                        <strong className="font-mono-tabular text-[#F4F1EA]">
                          {invasionInfo.attackPower}
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span className="text-[#C8C3B8]">
                        Defesa Alvo:{' '}
                        <strong className="font-mono-tabular text-[#F4F1EA]">
                          {invasionInfo.effectiveDefense}
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span
                        className={`font-semibold font-mono-tabular ${
                          invasionInfo.winChance >= 65
                            ? 'text-emerald-400'
                            : invasionInfo.winChance >= 45
                            ? 'text-amber-400'
                            : 'text-rose-400'
                        }`}
                      >
                        Chance: {invasionInfo.winChance}%
                      </span>
                    </div>

                    <div className="text-[#9BA3B0] flex flex-col gap-1">
                      <div className="flex items-center gap-1.5">
                        {!invasionInfo.adjacent ? (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span>Sem fronteira direta (-16% chance e +R$ 800 logística).</span>
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>
                              Fronteira direta · Impacto estimado: +{invasionInfo.heatGain}% Calor.
                            </span>
                          </>
                        )}
                      </div>
                      {invasionInfo.adjacentStaffBonus > 0 && (
                        <div className="text-sky-300 font-medium">
                          +{invasionInfo.adjacentStaffBonus} poder extra por Soldado(s) do Crime na divisa
                        </div>
                      )}
                      {invasionInfo.hasCounterAttackBonus && (
                        <div className="text-emerald-300 font-semibold flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>
                            Bônus de Contra-Ataque ativo: -40% custo e +14% chance contra este rival!
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (attackBlockReason) {
                        setAttackFeedback(attackBlockReason);
                        return;
                      }
                      setAttackFeedback(null);
                      triggerCombatShake();
                      onInvade(selectedTerritory.id, invasionInfo.soldiersUsed);
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-11 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      attackBlockReason
                        ? 'bg-amber-500/65 hover:bg-amber-500/85 text-[#0B0E12]'
                        : 'bg-amber-500 hover:bg-amber-400 text-[#0B0E12]'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    <span>
                      Atacar com {invasionInfo.soldiersUsed} soldados ({formatBRL(invasionInfo.cost)})
                    </span>
                  </button>
                </div>

                {(attackFeedback || attackBlockReason) && (
                  <div className="text-xs text-rose-400 font-medium pt-1">
                    {attackFeedback || attackBlockReason}
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>

      {/* Directory & Search across 309 Territories */}
      <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Diretório de Setores ({filteredTerritories.length} de 309)
            </h3>
            <p className="text-xs text-[#9BA3B0]">
              Clique em um setor para centralizar o mapa e comandar ações imediatas
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#9BA3B0] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar entre 309 setores..."
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#0B0E12] border border-white/10 text-xs text-[#F4F1EA] placeholder:text-[#6B7280] focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0B0E12] rounded-lg border border-white/8">
            {(
              [
                ['fronteira', 'Fronteira Atacável'],
                ['mine', 'Meus Setores'],
                ['neutro', 'Neutros'],
                ['rival', 'Rivais'],
                ['all', 'Todos'],
              ] as Array<[ListFilter, string]>
            ).map(([fId, label]) => (
              <button
                key={fId}
                type="button"
                onClick={() => setListFilter(fId)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  listFilter === fId
                    ? 'bg-[#1D2532] text-amber-400'
                    : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={zoneListFilter}
            onChange={(e) => setZoneListFilter(e.target.value as 'all' | ZoneName)}
            aria-label="Filtrar lista por zona"
            className="px-3 py-1.5 rounded-lg bg-[#0B0E12] border border-white/10 text-xs text-[#F4F1EA] focus:outline-none focus:border-amber-500"
          >
            <option value="all">Todas as Zonas</option>
            <option value="Zona Oeste">Zona Oeste (72)</option>
            <option value="Zona Norte">Zona Norte (85)</option>
            <option value="Baixada Fluminense">Baixada Fluminense (48)</option>
            <option value="Centro">Centro (30)</option>
            <option value="Zona Sul">Zona Sul (36)</option>
            <option value="Niterói & Leste">Niterói & Leste (38)</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
          {filteredTerritories.length === 0 ? (
            <div className="col-span-full py-6 text-center text-xs text-[#9BA3B0]">
              Nenhum território encontrado para este filtro.
            </div>
          ) : (
            filteredTerritories.slice(0, 90).map((t) => {
              const selected = t.id === selectedTerritory.id;
              const isMine = t.owner === state.playerFaction;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => (isMine ? centerOnTerritory(t) : jumpToAttackTarget(t))}
                  className={`text-left p-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-[#1C2430] border-amber-500/70'
                      : 'bg-[#0E131A] border-white/6 hover:border-white/20'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-xs shrink-0"
                        style={{ backgroundColor: getOwnerColor(t.owner) }}
                      />
                      <span className="text-xs font-semibold text-[#F4F1EA] truncate">
                        {t.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#9BA3B0] truncate mt-0.5">
                      {t.zone} · Def {t.defense}
                      {t.businesses && t.businesses.length > 0
                        ? ` · ${t.businesses.length} neg.`
                        : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-tabular text-[11px] text-emerald-400">
                      {formatBRL(t.baseIncome)}
                    </div>
                    {!isMine && (
                      <div className="text-[10px] font-bold text-amber-400">Atacar</div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Mobile Bottom-Sheet Territory Drawer (390px viewport friendly) */}
      <div className="lg:hidden sticky bottom-2 z-20 bg-[#131820]/95 backdrop-blur-md border border-amber-500/35 rounded-xl shadow-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-[#9BA3B0]">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: getOwnerColor(selectedTerritory.owner) }}
              />
              <span className="truncate">{getOwnerLabel(selectedTerritory.owner)}</span>
              <span>· Def {selectedTerritory.defense}</span>
            </div>
            <div className="text-sm font-bold text-[#F4F1EA] truncate">{selectedTerritory.name}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isPlayerOwned && invasionInfo ? (
              <button
                type="button"
                onClick={() => {
                  if (attackBlockReason) {
                    setAttackFeedback(attackBlockReason);
                    plannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    return;
                  }
                  triggerCombatShake();
                  onInvade(selectedTerritory.id, invasionInfo.soldiersUsed);
                }}
                className="min-h-11 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Atacar ({invasionInfo.winChance}%)
              </button>
            ) : (
              <button
                type="button"
                disabled={state.actionsRemaining <= 0 || state.cash < 1600}
                onClick={() => onFortify(selectedTerritory.id)}
                className="min-h-11 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[#0B0E12] text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Reforçar (+4)
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              className="min-h-11 px-2.5 rounded-lg bg-[#1B2330] border border-white/12 text-[#F4F1EA] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              aria-expanded={mobileSheetOpen}
              aria-label="Alternar detalhes rápidos do território"
            >
              {mobileSheetOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              <span>Setor</span>
            </button>
          </div>
        </div>

        {mobileSheetOpen && (
          <div className="pt-2 border-t border-white/8 grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false);
                dossierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="min-h-11 px-3 rounded-lg bg-[#1B2330] border border-white/10 text-[#F4F1EA] font-semibold cursor-pointer"
            >
              Abrir Painel do Setor
            </button>
            {isPlayerOwned && bestAttackableTarget ? (
              <button
                type="button"
                onClick={() => {
                  setMobileSheetOpen(false);
                  jumpToAttackTarget(bestAttackableTarget);
                }}
                className="min-h-11 px-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold cursor-pointer"
              >
                Ir p/ Fronteira ({bestAttackableTarget.name})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileSheetOpen(false);
                  plannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                className="min-h-11 px-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 font-semibold cursor-pointer"
              >
                Ajustar Tropas
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
