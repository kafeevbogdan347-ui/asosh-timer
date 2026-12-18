import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AsoshikAvatar } from '../screens/AssistantScreen';
import { speakAnswer, stopVoice, unlockAudio } from '../services/voiceGemini';

const steps: [string, string, string, number?][] = [
  ['', 'Привет! Я Асошик', 'Покажу пять фишек таймера и ещё пару хитростей. Следи за голубой рамкой!', 0],
  ['games', 'Игры на перемене', 'Нажми на геймпад внизу и выбери игру. Как начнётся урок, игра закроется сама.', 1],
  ['board', 'Экран для ТВ', 'Открой плитку с телевизором. Выведи экран на большой дисплей, чтобы весь класс видел время до звонка.', 2],
  ['chat', 'Чат класса', 'Нажми на значок чата. Если приложение попросит код класса, узнай его у классного руководителя.', 3],
  ['homework', 'Домашние задания', 'Открой книжку внизу. Выбери предмет и запиши задание. Проверь, кому оно будет видно.', 4],
  ['timer', 'До звонка', 'Нажми на карточку звонка. Откроется подробный таймер на сегодня.', 5],
  ['schedule', 'Где следующий урок?', 'Стоп! Прежде чем бежать по коридору, нажми на карточку расписания. Сверь предмет и номер кабинета. Теперь можно идти!'],
  ['backpack', 'Собираем портфель', 'Открой портфель. Я уже составил список по расписанию. Положил учебник в рюкзак? Отметь его в списке!'],
  ['helper', 'Теперь твоя очередь!', 'Нажми на меня и спроси, например, как делить дроби. А если захочешь пройти экскурсию ещё раз, кнопка ждёт внизу главного экрана.'],
];

export function AsoshTour({profile}: {profile: string}) {
  const key = 'asosh.tour.1.' + profile;
  const [index, setIndex] = useState(() => {
    try { return localStorage.getItem(key) ? -1 : 0; } catch { return 0; }
  });
  const [sound, setSound] = useState(true);
  const [hint, setHint] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [box, setBox] = useState<DOMRect>();
  const [target, title, copy, clip] = steps[index] || steps[0];
  const open = index >= 0;
  function stop() { audio.current?.pause(); stopVoice(); }
  function finish() {
    stop();
    try { localStorage.setItem(key, '1'); } catch {}
    setIndex(-1);
  }
  useEffect(() => {
    const replay = () => setIndex(0);
    window.addEventListener('asosh-tour', replay);
    return () => window.removeEventListener('asosh-tour', replay);
  }, []);
  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    modal.showModal();
    return () => modal.close();
  }, [open]);
  useLayoutEffect(() => {
    setBox(undefined);
    if (!open || !target) return;
    const el = document.querySelector<HTMLElement>('[data-guide="' + target + '"]');
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const measure = () => setBox(el.getBoundingClientRect());
    measure();
    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [target, open]);
  useEffect(() => {
    if (!open || !sound) return;
    const player = audio.current!;
    let active = true;
    setHint('');
    if (clip !== undefined) {
      player.src = import.meta.env.BASE_URL + 'tour/' + clip + '.mp3';
      player.play().catch(() => { if (active) setHint('Нажми «Слушать» для озвучки'); });
    } else {
      speakAnswer(copy, 'ru-RU', () => {}).then(mode => {
        if (active && mode === 'none') setHint('Озвучка недоступна');
      });
    }
    return () => { active = false; player.pause(); stopVoice(); };
  }, [index, sound]);
  if (!open) return null;
  const above = box && box.top + box.height / 2 >= innerHeight * 0.49;
  return <dialog ref={dialog} aria-labelledby="tour-title" onCancel={finish}
    className="fixed inset-0 m-0 w-full h-full max-w-none max-h-none bg-transparent p-0 text-white backdrop:bg-transparent">
    <audio ref={audio} />
    {box ? <div style={{position:'fixed', top:box.top-3, left:box.left-3, width:box.width+6, height:box.height+6,
      border:'3px solid #67e8f9', borderRadius:18, boxShadow:'0 0 0 200vmax #020617c9'}}/> : <div className="fixed inset-0 bg-slate-950/80"/>}
    <section style={{position:'fixed', left:'50%', transform:box?'translateX(-50%)':'translate(-50%,-50%)',
      top:!box?'50%':above?'max(12px,env(safe-area-inset-top))':undefined,
      bottom:box && !above?'max(12px,env(safe-area-inset-bottom))':undefined,
      maxHeight:box?'45dvh':'85dvh', width:'min(94vw,420px)'}}
      className="overflow-auto rounded-3xl bg-slate-900 border border-cyan-300/40 p-4 shadow-xl">
      <div className="flex items-center gap-3"><AsoshikAvatar size={44}/>
        <strong className="text-cyan-300">Асошик · {index+1}/{steps.length}</strong>
        <button className="ml-auto p-2 text-sm" onClick={finish}>Пропустить</button>
      </div>
      <div aria-live="polite">
        <h2 id="tour-title" className="font-black text-xl mt-3">{title}</h2>
        <p className="my-2 text-sm leading-5">{copy}</p>
      </div>
      {sound && hint && <small>{hint}</small>}
      <div className="flex items-center gap-2 mt-3 text-sm font-bold">
        <button className="p-2" onClick={() => {
          unlockAudio();
          if (hint && sound && clip !== undefined) audio.current?.play().then(()=>setHint('')).catch(()=>setHint('Озвучка недоступна'));
          else setSound(!sound);
        }}>{!sound || hint ? 'Слушать' : 'Без звука'}</button>
        {index > 0 && <button className="p-2 ml-auto" onClick={()=>setIndex(index-1)}>Назад</button>}
        <button className="ml-auto rounded-xl bg-cyan-300 text-slate-950 px-4 py-3" onClick={()=>{
          if (sound) unlockAudio();
          if (index === steps.length-1) finish(); else setIndex(index+1);
        }}>{index === steps.length-1?'Готово':'Далее'}</button>
      </div>
    </section>
  </dialog>;
}
