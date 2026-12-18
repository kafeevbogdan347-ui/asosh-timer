import React, { useState } from 'react';
import { LanguageType } from '../types';
import { DICT } from '../data/constants';
import { CLASS_LIST } from '../data/classCodes';

interface SelectClassScreenProps {
  shift: string;
  subGroup: number;
  onSelectShift: (shift: string) => void;
  onSelectSubGroup: (grp: number) => void;
  onSelectClass: (cls: string) => void;
  onLogoTap: () => void;
  onGoAbout: () => void;
  lang: LanguageType;
  timeStr: string;
  dayName: string;
  teacherName: string | null; // учитель выбирает любой класс без кода
  onTeacher: () => void;
}

export const SelectClassScreen: React.FC<SelectClassScreenProps> = ({
  shift,
  subGroup,
  onSelectShift,
  onSelectSubGroup,
  onSelectClass,
  onLogoTap,
  onGoAbout,
  lang,
  timeStr,
  dayName,
  teacherName,
  onTeacher,
}) => {
  const [selectedParallel, setSelectedParallel] = useState<number | null>(null);
  const d = DICT[lang] || DICT.ru;

  // Параллели и буквы — только те классы, что есть в расписании школы
  const grades = [...new Set(CLASS_LIST.map((c) => c.grade))];
  const lettersOf = (g: number) => CLASS_LIST.filter((c) => c.grade === g).map((c) => c.letter);

  return (
    <div className="space-y-3 screen-enter">
      {/* Шапка */}
      <div className="card text-center">
        <h1 className="text-2xl font-black select-none text-cyan-300" onClick={onLogoTap}>
          Выбери свой класс
        </h1>
        <p className="text-white/70 text-xs mt-1 max-w-md mx-auto">
          Выбери класс, чтобы увидеть его расписание и домашку.
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-3">
          <button type="button" className="btn darkBtn justify-center text-xs" onClick={onTeacher}>
            👩‍🏫 {teacherName ? 'Кабинет учителя' : 'Я учитель'}
          </button>
        </div>
      </div>


      {/* Смена и подгруппа */}
      <div className="card">
        <h2 className="text-lg font-black mb-3 text-cyan-300">{d.shift}</h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className={`choice ${shift === '1' ? 'active' : ''}`}
            onClick={() => onSelectShift('1')}
          >
            ☀️ 1 смена (Утро)
          </button>
          <button
            type="button"
            className={`choice ${shift === '2' ? 'active' : ''}`}
            onClick={() => onSelectShift('2')}
          >
            🌙 2 смена (Обед)
          </button>
        </div>

        <label className="text-xs font-bold text-white/70 mt-4 mb-2 block">{d.subg}</label>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            className={`choice ${subGroup === 1 ? 'active' : ''}`}
            onClick={() => onSelectSubGroup(1)}
          >
            1 подгруппа
          </button>
          <button
            type="button"
            className={`choice ${subGroup === 2 ? 'active' : ''}`}
            onClick={() => onSelectSubGroup(2)}
          >
            2 подгруппа
          </button>
        </div>
      </div>

      {/* Выбор параллели и класса */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-black text-cyan-300">
            {selectedParallel ? `${selectedParallel} класс: выбери букву` : d.grade}
          </h2>
        </div>

        {!selectedParallel ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {grades.map((g) => (
              <button
                key={g}
                type="button"
                className="choice py-3"
                onClick={() => setSelectedParallel(g)}
              >
                <div className="text-lg font-black">{g} класс</div>
                <div className="text-[11px] text-white/70">{lettersOf(g).join(' • ')}</div>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {lettersOf(selectedParallel).map((l) => {
                const fullCls = `${selectedParallel}${l}`;
                return (
                  <button type="button" className="choice py-3" key={fullCls} onClick={() => onSelectClass(fullCls)}>
                    {fullCls}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn darkBtn justify-center text-sm"
              onClick={() => setSelectedParallel(null)}
            >
              {d.back}
            </button>
          </div>
        )}
      </div>

    </div>
  );
};
