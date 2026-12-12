import { Suspense, lazy, useEffect, useState } from 'react';
import { shouldAutoOpenTour } from './components/QuickStartTour';
import { TitleMenu } from './components/TitleMenu';
import {
  DifficultyId,
  GameDataState,
  GameMode,
  HighScoreRecord,
  MajorFactionId,
} from './types/game';
import { soundFx } from './utils/soundFx';

const GameWorkspace = lazy(() =>
  import('./components/GameWorkspace').then((m) => ({ default: m.GameWorkspace }))
);

const RECORDS_STORAGE_KEY = 'rei_do_submundo_records_v3';

function readRecordsQuick(): HighScoreRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as HighScoreRecord[];
  } catch {
    return [];
  }
}

export default function App() {
  const [sessionState, setSessionState] = useState<{
    state: GameDataState;
    startTour: boolean;
    sessionKey: number;
  } | null>(null);
  const [savedGame, setSavedGame] = useState<GameDataState | null>(null);
  const [records, setRecords] = useState<HighScoreRecord[]>(() => readRecordsQuick());

  useEffect(() => {
    if (sessionState) return;
    let active = true;
    import('./engine/save')
      .then((mod) => {
        if (!active) return;
        setSavedGame(mod.loadGameFromStorage());
        setRecords(mod.loadRecords());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sessionState]);

  const handleStartGame = async (
    faction: MajorFactionId,
    difficulty: DifficultyId,
    mode: GameMode = 'padrao',
    customSeed?: string
  ) => {
    soundFx.playClick();
    const { createNewGame } = await import('./engine/save');
    const fresh = createNewGame(faction, difficulty, customSeed, mode);
    setSessionState({
      state: fresh,
      startTour: shouldAutoOpenTour(),
      sessionKey: Date.now(),
    });
  };

  const handleResumeGame = () => {
    if (!savedGame) return;
    soundFx.playClick();
    setSessionState({
      state: savedGame,
      startTour: false,
      sessionKey: Date.now(),
    });
  };

  const handleReturnMenu = () => {
    soundFx.playClick();
    setSessionState(null);
    setRecords(readRecordsQuick());
  };

  if (!sessionState) {
    return (
      <TitleMenu
        savedGame={savedGame}
        records={records}
        onStartGame={handleStartGame}
        onResumeGame={handleResumeGame}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0B0E12] text-[#F4F1EA] flex items-center justify-center text-sm text-[#9BA3B0]">
          Carregando mesa tática do Rio...
        </div>
      }
    >
      <GameWorkspace
        key={sessionState.sessionKey}
        initialState={sessionState.state}
        startTourOnMount={sessionState.startTour}
        onReturnMenu={handleReturnMenu}
      />
    </Suspense>
  );
}


