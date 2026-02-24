import React, { useState, useEffect } from 'react';
import { LeaderboardEntry } from '../types';
import { API_BASE_URL } from '../constants';

const API_URL = API_BASE_URL;

interface LeaderboardProps {
  onClose?: () => void;
}

const Leaderboard: React.FC<LeaderboardProps> = ({ onClose }) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadLeaderboard = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${API_URL}/leaderboard`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (res.ok) {
          const data = await res.json();
          console.log('📊 Leaderboard data:', data);
          setLeaderboard(data);
        } else {
          console.error('Leaderboard API hatası:', res.status, await res.text());
        }
      } catch (error) {
        console.error('Leaderboard yükleme hatası:', error);
      }
      setLoading(false);
    };

    loadLeaderboard();
  }, []);

  const getMedal = (rank: number): string => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return `#${rank}`;
    }
  };

  const getRankStyle = (rank: number): string => {
    switch (rank) {
      case 1: return 'bg-gradient-to-r from-yellow-400 to-amber-500 text-white';
      case 2: return 'bg-gradient-to-r from-slate-300 to-slate-400 text-slate-800';
      case 3: return 'bg-gradient-to-r from-orange-400 to-orange-500 text-white';
      default: return 'bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300';
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-zinc-800 rounded-2xl p-6 border border-slate-200 dark:border-zinc-700 animate-pulse">
        <div className="h-8 bg-slate-200 dark:bg-zinc-700 rounded w-48 mb-4"></div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-slate-100 dark:bg-zinc-700 rounded-xl"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-800 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden shadow-xl">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-3xl">🏆</span>
          <div>
            <h2 className="text-xl font-bold text-white">Liderlik Tablosu</h2>
            <p className="text-indigo-200 text-sm">En yüksek puanlı kullanıcılar</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors text-white"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Content */}
      <div className="p-6">
        {leaderboard.length === 0 ? (
          <div className="text-center py-8">
            <span className="text-4xl mb-4 block">📊</span>
            <p className="text-slate-500 dark:text-zinc-400">Henüz sipariş geçmişi yok</p>
          </div>
        ) : (
          <div className="space-y-3 h-[400px] overflow-scroll pr-2">
            {leaderboard.map((entry, index) => (
              <div
                key={entry.username}
                className={`flex items-center gap-4 p-4 rounded-xl ${
                  index < 3 
                    ? 'bg-gradient-to-r from-slate-50 to-white dark:from-zinc-700/50 dark:to-zinc-800 border border-slate-200 dark:border-zinc-600' 
                    : 'bg-slate-50 dark:bg-zinc-700/30 border border-transparent'
                }`}
              >
                {/* Rank */}
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${getRankStyle(index + 1)}`}>
                  {getMedal(index + 1)}
                </div>

                {/* User Info */}
                <div className="flex-1">
                  <h3 className="font-bold text-slate-800 dark:text-white">{entry.username}</h3>
                  <p className="text-sm text-slate-500 dark:text-zinc-400">
                    {entry.totalOrders} sipariş • ₺{entry.totalSpent.toFixed(0)}
                  </p>
                </div>

                {/* Score */}
                <div className="text-right">
                  <div className="font-bold text-2xl text-indigo-600 dark:text-indigo-400">
                    {entry.score.toFixed(0)}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400">puan</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Fun Stats */}
        {leaderboard.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-200 dark:border-zinc-700">
            <h3 className="text-sm font-bold text-slate-500 dark:text-zinc-400 mb-3 uppercase tracking-wider">
              📈 İstatistikler
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {leaderboard.reduce((sum, e) => sum + e.totalOrders, 0)}
                </div>
                <p className="text-xs text-indigo-500 dark:text-indigo-300 font-medium">Toplam Sipariş</p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  ₺{leaderboard.reduce((sum, e) => sum + e.totalSpent, 0).toFixed(0)}
                </div>
                <p className="text-xs text-emerald-500 dark:text-emerald-300 font-medium">Toplam Harcama</p>
              </div>
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {leaderboard.length}
                </div>
                <p className="text-xs text-purple-500 dark:text-purple-300 font-medium">Aktif Üye</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;
