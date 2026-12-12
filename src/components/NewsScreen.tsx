import React, { useState } from 'react';
import { Newspaper, Landmark, ShieldAlert, TrendingUp } from 'lucide-react';
import { HERO_SKYLINE_URL } from '../data/gameData';
import { GameDataState, NewsCategory } from '../types/game';
import { formatBRL } from '../utils/gameEngine';

interface NewsScreenProps {
  state: GameDataState;
  onSupportCandidate: (candidate: 'Linha Dura' | 'Negociador') => void;
}

type CategoryFilter = 'Todas' | NewsCategory;

export const NewsScreen: React.FC<NewsScreenProps> = ({ state, onSupportCandidate }) => {
  const [filter, setFilter] = useState<CategoryFilter>('Todas');

  const newsList = state.newsFeed || [];
  const filteredNews = newsList.filter((item) =>
    filter === 'Todas' ? true : item.category === filter
  );

  const govEffectText =
    state.politics.currentGovernor === 'Linha Dura'
      ? 'Calor semanal +2% · Custo de Arrego +25%'
      : state.politics.currentGovernor === 'Negociador'
      ? 'Calor semanal -2% · Custo de Arrego -20%'
      : 'Pressão policial neutra e custo padrão de arregos';

  const categories: CategoryFilter[] = [
    'Todas',
    'Invasão',
    'Morte',
    'Eleição',
    'Segurança',
    'Economia',
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header + Political / Election Desk */}
      <div className="relative bg-[#131820] border border-white/10 rounded-xl p-3.5 sm:p-5 space-y-3.5 sm:space-y-5 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-28 sm:h-32 pointer-events-none overflow-hidden">
          <img
            src={HERO_SKYLINE_URL}
            alt="Panorama noturno da cidade"
            loading="lazy"
            className="w-full h-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#131820]/40 via-[#131820]/80 to-[#131820]" />
        </div>

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Newspaper className="w-3.5 h-3.5" />
              <span>Imprensa & Bastidores · {newsList.length} edições</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA] mt-0.5">
              Gazeta do Submundo — Notícias do Rio
            </h2>
            <p className="text-xs text-[#9BA3B0] mt-1">
              Invasões, execuções, oscilações do mercado e eleições que alteram as regras da cidade.
            </p>
          </div>
        </div>

        {/* Election & Government Impact Bar */}
        <div className="relative bg-[#0E131A] border border-white/8 rounded-lg p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-center">
          <div className="lg:col-span-7 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F1EA]">
                <Landmark className="w-3.5 h-3.5 text-amber-400" />
                Governo Atual: {state.politics.currentGovernor}
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="font-mono-tabular text-amber-400">
                Eleição em {state.politics.weeksUntilElection} sem.
              </span>
            </div>
            <p className="text-xs text-[#9BA3B0]">
              Efeito ativo na cidade: <strong className="text-[#D4CFC4]">{govEffectText}</strong>
            </p>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-start lg:justify-end gap-2">
            <button
              type="button"
              disabled={
                state.cash < 7500 ||
                state.politics.playerSupportedCandidate === 'Negociador'
              }
              onClick={() => onSupportCandidate('Negociador')}
              className={`min-h-10 sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-45 ${
                state.politics.playerSupportedCandidate === 'Negociador'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : 'bg-[#171F2B] hover:bg-[#202A3A] border-white/10 text-[#F4F1EA]'
              }`}
            >
              {state.politics.playerSupportedCandidate === 'Negociador'
                ? 'Apoiando Chapa Negociador'
                : `Financiar Negociador (${formatBRL(7500)})`}
            </button>

            <button
              type="button"
              disabled={
                state.cash < 7500 ||
                state.politics.playerSupportedCandidate === 'Linha Dura'
              }
              onClick={() => onSupportCandidate('Linha Dura')}
              className={`min-h-10 sm:min-h-0 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-45 ${
                state.politics.playerSupportedCandidate === 'Linha Dura'
                  ? 'bg-sky-500/20 border-sky-500/50 text-sky-300'
                  : 'bg-[#171F2B] hover:bg-[#202A3A] border-white/10 text-[#F4F1EA]'
              }`}
            >
              {state.politics.playerSupportedCandidate === 'Linha Dura'
                ? 'Apoiando Linha Dura'
                : `Financiar Linha Dura (${formatBRL(7500)})`}
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#131820] border border-white/10 rounded-lg w-full sm:w-fit">
        {categories.map((cat) => {
          const count =
            cat === 'Todas'
              ? newsList.length
              : newsList.filter((item) => item.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === cat
                  ? 'bg-amber-500 text-[#0B0E12]'
                  : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* News Feed List */}
      <div className="space-y-3">
        {filteredNews.length === 0 ? (
          <div className="bg-[#131820] border border-white/10 rounded-xl p-6 sm:p-8 text-center space-y-3">
            <div className="text-sm text-[#9BA3B0]">
              Nenhuma notícia registrada nesta categoria até o momento.
            </div>
            {filter !== 'Todas' && newsList.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('Todas')}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-xs font-bold cursor-pointer"
              >
                Ver todas as notícias ({newsList.length})
              </button>
            )}
          </div>
        ) : (
          filteredNews.map((item) => {
            const catColor =
              item.category === 'Morte'
                ? 'text-rose-400'
                : item.category === 'Invasão'
                ? 'text-amber-400'
                : item.category === 'Eleição'
                ? 'text-sky-400'
                : item.category === 'Economia'
                ? 'text-emerald-400'
                : 'text-orange-400';

            return (
              <article
                key={item.id}
                className={`bg-[#131820] border rounded-xl p-4 sm:p-5 space-y-2 ${
                  item.major ? 'border-amber-500/35' : 'border-white/8'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`font-semibold ${catColor}`}>{item.category}</span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="font-mono-tabular text-[#9BA3B0]">Semana {item.week}</span>
                    {item.major && (
                      <>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className="text-amber-400 font-semibold">Edição Extra</span>
                      </>
                    )}
                  </div>
                </div>

                <h3 className="font-display text-lg sm:text-xl font-bold text-[#F4F1EA] leading-snug">
                  {item.headline}
                </h3>

                <p className="text-xs sm:text-sm text-[#C8C3B8] leading-relaxed">{item.body}</p>

                <div className="pt-2 border-t border-white/6 flex items-center gap-2 text-xs font-mono-tabular text-amber-300">
                  {item.category === 'Economia' ? (
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>Impacto: {item.impactSummary}</span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
