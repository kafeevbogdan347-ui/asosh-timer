import React, { useEffect, useState } from 'react';
import { getLocalAccount } from '../services/accounts';
import { onPremiumLoaded, premiumUntilOf, isPremiumUid } from '../services/premium';
import { PREMIUM_FOREVER, PREMIUM_PAYMENT_TEXT, VIP_THEME_IDS } from '../utils/premium';
import { THEMES } from '../data/themes';
import { ThemeType } from '../types';

interface PremiumScreenProps {
  onBack: () => void;
  onTryTheme?: (id: ThemeType) => void; // без премиума — примерка на минуту, с премиумом — включить
}

const PERKS: { icon: string; title: string; text: string }[] = [
  { icon: '⭐', title: 'Значок «Премиум»', text: 'Рядом с ником в чате и в профиле — видят все' },
  { icon: '✨', title: 'Золотой ник и рамка', text: 'Золотое имя в чате и золотая рамка вокруг аватарки' },
  { icon: '🤖', title: '500 сообщений Асошику', text: 'В день вместо 100' },
  { icon: '🎨', title: `${VIP_THEME_IDS.length} VIP-тем с живыми эффектами`, text: 'Золото, голограмма, бриллианты, неоновый дождь, изумруды, обсидиан, рубин, драконьи искры, сверхновая, жемчуг и розовое золото' },
  { icon: '🎯', title: 'Свой цвет акцента', text: 'Любой цвет кнопок, текущего урока и меню — поверх любой темы' },
  { icon: '👀', title: 'Примерка бесплатно', text: 'Любую VIP-тему можно примерить на минуту ещё до покупки' },
];

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

export const PremiumScreen: React.FC<PremiumScreenProps> = ({ onBack, onTryTheme }) => {
  const [, setRev] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => onPremiumLoaded(() => setRev((n) => n + 1)), []);

  // ID — uid аккаунта. У гостя его нет: гостевой вход пропадает при переустановке
  const account = getLocalAccount();
  const uid = account?.uid || '';
  const until = premiumUntilOf(uid);
  const active = Boolean(uid) && isPremiumUid(uid);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(uid);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = uid;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="card screen-enter space-y-4 max-w-2xl mx-auto">
      <div className="text-center space-y-1">
        <div className="text-4xl">⭐</div>
        <h2 className="text-2xl font-black premium-nick inline-block">АСОШ Премиум</h2>
        <p className="text-sm font-black text-white">10 ₽ в неделю</p>
      </div>

      {active && until && (
        <div className="p-3 rounded-2xl bg-yellow-500/15 border border-yellow-400/50 text-center text-sm font-black text-yellow-200">
          {until >= PREMIUM_FOREVER ? '⭐ Премиум навсегда' : `⭐ Премиум до ${fmtDate(until)}`}
        </div>
      )}

      <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
        <h3 className="text-sm font-black text-white">Что даёт</h3>
        {PERKS.map((p) => (
          <div key={p.title} className="flex gap-2.5 items-start">
            <span className="text-xl leading-none shrink-0">{p.icon}</span>
            <div className="min-w-0">
              <div className="text-xs font-black text-white">{p.title}</div>
              <div className="text-[11px] text-white/65 leading-snug">{p.text}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Витрина VIP-тем: превью и примерка */}
      <div className="p-3.5 rounded-2xl bg-white/5 border border-yellow-400/30 space-y-2.5">
        <h3 className="text-sm font-black text-yellow-200">🎨 VIP-коллекция</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {THEMES.filter((t) => t.vip).map((t) => (
            <button
              key={t.id}
              type="button"
              className="vip-tile relative text-left rounded-2xl overflow-hidden"
              onClick={() => onTryTheme?.(t.id)}
            >
              {t.fx && <span className="vip-fx-badge">{t.fx}</span>}
              <div className="h-20 p-2" style={{ background: t.preview.background }}>
                <div
                  className="h-full p-1.5 flex items-end"
                  style={{ background: t.preview.card, border: `1.5px solid ${t.preview.border}`, borderRadius: t.preview.radius, color: t.preview.text, fontFamily: t.preview.font }}
                >
                  <span className="text-[9px] font-bold px-1.5 py-0.5" style={{ background: t.preview.accent, color: t.light ? '#fff' : '#000', borderRadius: t.preview.radius / 2 }}>
                    10:45
                  </span>
                </div>
              </div>
              <div className="p-2 bg-black/30">
                <div className="text-[11px] font-black text-white truncate">{t.name}</div>
                <div className="text-[10px] font-bold text-yellow-200">{active ? '✓ Включить' : '👀 Примерить'}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {uid ? (
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5 text-xs text-white/80 leading-relaxed">
          <h3 className="text-sm font-black text-white">{active ? 'Продлить' : 'Как получить'}</h3>
          <p>{PREMIUM_PAYMENT_TEXT}</p>
          <p className="text-white/60">Премиум включат вручную, обычно в течение дня. Повторная оплата прибавляет 7 дней к оставшемуся сроку.</p>
          <div className="p-2 rounded-xl bg-black/30 border border-white/10 font-mono text-[11px] text-cyan-200 break-all select-all" data-no-tr>
            {uid}
          </div>
          <button type="button" className="btn w-full justify-center" onClick={copyId}>
            {copied ? '✓ ID скопирован' : '📋 Скопировать мой ID'}
          </button>
        </div>
      ) : (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-xs text-amber-100 leading-relaxed">
          <b>Сначала создай аккаунт:</b> ID у гостя пропадает при переустановке. Аккаунт создаётся в разделе «Аккаунт» —
          логин и пароль, и премиум будет работать на любом телефоне.
        </div>
      )}

      <button type="button" className="btn darkBtn w-full justify-center" onClick={onBack}>
        Назад
      </button>
    </div>
  );
};
