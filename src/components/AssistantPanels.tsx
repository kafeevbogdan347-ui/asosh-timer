// Панели Асошика: список чатов (открыть, переименовать, удалить) и «Что Асошик помнит».
import React, { useMemo, useState } from 'react';
import { Brain, Check, MessageSquarePlus, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  AssistantChat,
  clearMemory,
  deleteChat,
  loadChats,
  loadMemory,
  MAX_FACT_LEN,
  MAX_FACTS,
  MemoryFact,
  memoryEnabled,
  removeFact,
  rememberFact,
  renameChat,
  setMemoryEnabled,
  updateFact,
} from '../services/assistantStore';

const fmtWhen = (ts: number) => {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (sameDay) return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === yest.toDateString()) return 'вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
};

const lastPreview = (c: AssistantChat) => {
  const m = c.messages[c.messages.length - 1];
  if (!m) return '';
  const t = m.text.replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim();
  return `${m.role === 'user' ? 'Ты: ' : ''}${t.slice(0, 70)}`;
};

export const ChatsPanel: React.FC<{
  activeId: string | null;
  busy: boolean;
  onOpen: (id: string) => void;
  onNew: () => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}> = ({ activeId, busy, onOpen, onNew, onDeleted, onClose }) => {
  const [chats, setChats] = useState<AssistantChat[]>(loadChats);
  const [q, setQ] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return chats;
    return chats.filter((c) => c.title.toLowerCase().includes(s) || c.messages.some((m) => m.text.toLowerCase().includes(s)));
  }, [chats, q]);

  const saveRename = (id: string) => {
    renameChat(id, editText);
    setEditId(null);
    setChats(loadChats());
  };

  const remove = (id: string) => {
    if (confirmDel !== id) {
      setConfirmDel(id);
      return;
    }
    deleteChat(id);
    setConfirmDel(null);
    setChats(loadChats());
    onDeleted(id);
  };

  return (
    <div className="asoshik-panel" role="region" aria-label="Мои чаты">
      <div className="asoshik-panel-head">
        <span className="font-black">Мои чаты</span>
        <span className="text-[11px] text-white/55 font-semibold">{chats.length}</span>
        <button type="button" className="asoshik-wbtn accent ml-auto" onClick={onNew} disabled={busy}>
          <MessageSquarePlus className="w-3.5 h-3.5" />
          <span>Новый чат</span>
        </button>
        <button type="button" className="asoshik-icon-btn" onClick={onClose} aria-label="Закрыть список чатов">
          <X className="w-4 h-4" />
        </button>
      </div>

      {chats.length > 3 && (
        <label className="asoshik-search">
          <Search className="w-3.5 h-3.5 opacity-60" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти в чатах…" aria-label="Поиск по чатам" />
        </label>
      )}

      {chats.length === 0 && (
        <div className="text-xs text-white/60 text-center py-6">
          Здесь появятся твои разговоры с Асошиком. Задай вопрос — и чат сохранится, к нему можно будет вернуться.
        </div>
      )}
      {chats.length > 0 && shown.length === 0 && <div className="text-xs text-white/60 text-center py-4">Ничего не нашлось</div>}

      <div className="asoshik-chat-list">
        {shown.map((c) => (
          <div key={c.id} className={`asoshik-chat-row ${c.id === activeId ? 'active' : ''}`}>
            {editId === c.id ? (
              <form
                className="flex items-center gap-1.5 flex-1 min-w-0"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveRename(c.id);
                }}
              >
                <input
                  autoFocus
                  value={editText}
                  maxLength={60}
                  onChange={(e) => setEditText(e.target.value)}
                  className="asoshik-inline-input"
                  aria-label="Название чата"
                />
                <button type="submit" className="asoshik-icon-btn" aria-label="Сохранить название">
                  <Check className="w-4 h-4" />
                </button>
                <button type="button" className="asoshik-icon-btn" onClick={() => setEditId(null)} aria-label="Отменить">
                  <X className="w-4 h-4" />
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  className="flex-1 min-w-0 text-left cursor-pointer disabled:cursor-default"
                  disabled={busy}
                  onClick={() => onOpen(c.id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-bold truncate">{c.title}</span>
                    <span className="text-[10.5px] text-white/50 ml-auto shrink-0 tabular-nums">{fmtWhen(c.updated)}</span>
                  </div>
                  <div className="text-[11px] text-white/55 truncate">{lastPreview(c)}</div>
                </button>
                <button
                  type="button"
                  className="asoshik-icon-btn"
                  onClick={() => {
                    setEditId(c.id);
                    setEditText(c.title);
                    setConfirmDel(null);
                  }}
                  aria-label={`Переименовать чат «${c.title}»`}
                  title="Переименовать"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  className={`asoshik-icon-btn ${confirmDel === c.id ? 'danger' : ''}`}
                  onClick={() => remove(c.id)}
                  disabled={busy && c.id === activeId}
                  aria-label={confirmDel === c.id ? 'Точно удалить?' : `Удалить чат «${c.title}»`}
                  title={confirmDel === c.id ? 'Нажми ещё раз, чтобы удалить' : 'Удалить'}
                >
                  {confirmDel === c.id ? <span className="text-[10.5px] font-black px-1">Удалить?</span> : <Trash2 className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const MemoryPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [facts, setFacts] = useState<MemoryFact[]>(loadMemory);
  const [on, setOn] = useState(memoryEnabled);
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const refresh = () => setFacts(loadMemory());

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const res = rememberFact(draft);
    if (res.ok) {
      setDraft('');
      setNote('');
    } else setNote(res.reason || '');
    refresh();
  };

  const toggle = () => {
    setMemoryEnabled(!on);
    setOn(!on);
    setNote('');
  };

  const saveEdit = (id: string) => {
    if (!updateFact(id, editText)) {
      setNote('Такие личные данные (адрес, телефон, почту, пароли) Асошик не хранит');
      return;
    }
    setEditId(null);
    setNote('');
    refresh();
  };

  return (
    <div className="asoshik-panel" role="region" aria-label="Что Асошик помнит">
      <div className="asoshik-panel-head">
        <Brain className="w-4 h-4 text-cyan-300" />
        <span className="font-black">Что Асошик помнит</span>
        <button type="button" className="asoshik-icon-btn ml-auto" onClick={onClose} aria-label="Закрыть память">
          <X className="w-4 h-4" />
        </button>
      </div>

      <label className="asoshik-switch-row">
        <span className="flex-1">
          <span className="block text-[13px] font-bold">Помнить меня между чатами</span>
          <span className="block text-[11px] text-white/55">
            Асошик сам запоминает имя, класс, любимые и трудные предметы, цели. Адрес, телефон и пароли — никогда. Хранится только на этом устройстве.
          </span>
        </span>
        <input type="checkbox" checked={on} onChange={toggle} className="asoshik-switch" aria-label="Долгая память" />
      </label>

      {on && (
        <form onSubmit={add} className="flex items-center gap-1.5">
          <input
            value={draft}
            maxLength={MAX_FACT_LEN}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Например: люблю, когда объясняют на примерах"
            className="asoshik-inline-input"
            aria-label="Новый факт для памяти"
          />
          <button type="submit" className="asoshik-icon-btn accent" disabled={!draft.trim()} aria-label="Добавить в память">
            <Plus className="w-4 h-4" />
          </button>
        </form>
      )}
      {note && <div className="text-[11px] font-bold text-amber-300">{note}</div>}

      {facts.length === 0 ? (
        <div className="text-xs text-white/60 text-center py-5">
          {on ? 'Пока ничего. Расскажи о себе в чате или скажи «Запомни, что…»' : 'Память выключена — Асошик ничего нового не запоминает.'}
        </div>
      ) : (
        <ul className="asoshik-chat-list">
          {[...facts].reverse().map((f) => (
            <li key={f.id} className="asoshik-chat-row">
              {editId === f.id ? (
                <form
                  className="flex items-center gap-1.5 flex-1 min-w-0"
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveEdit(f.id);
                  }}
                >
                  <input
                    autoFocus
                    value={editText}
                    maxLength={MAX_FACT_LEN}
                    onChange={(e) => setEditText(e.target.value)}
                    className="asoshik-inline-input"
                    aria-label="Изменить факт"
                  />
                  <button type="submit" className="asoshik-icon-btn" aria-label="Сохранить">
                    <Check className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <>
                  <span className="flex-1 min-w-0 text-[12.5px] leading-snug">{f.text}</span>
                  <button
                    type="button"
                    className="asoshik-icon-btn"
                    onClick={() => {
                      setEditId(f.id);
                      setEditText(f.text);
                    }}
                    aria-label={`Изменить: ${f.text}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    className="asoshik-icon-btn"
                    onClick={() => {
                      removeFact(f.id);
                      refresh();
                    }}
                    aria-label={`Забыть: ${f.text}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {facts.length > 0 && (
        <div className="flex items-center justify-between text-[11px] text-white/55">
          <span>
            {facts.length} из {MAX_FACTS}
          </span>
          <button
            type="button"
            className={`asoshik-wbtn ${confirmClear ? '!bg-rose-500 !text-white !border-rose-400' : ''}`}
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              clearMemory();
              setConfirmClear(false);
              refresh();
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{confirmClear ? 'Точно забыть всё?' : 'Забыть всё'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
