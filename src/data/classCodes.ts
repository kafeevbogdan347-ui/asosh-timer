import { OFFICIAL_SCHEDULE_2026, SECOND_SHIFT_CLASSES } from './schoolSchedule';

// Реестр классов МОУ АСОШ №2

export interface ClassCodeInfo {
  className: string;
  grade: number;
  letter: string;
  defaultShift: '1' | '2';
}

// Только классы, которые есть в официальном расписании; смена берётся оттуда же
export const CLASS_LIST: ClassCodeInfo[] = Object.keys(OFFICIAL_SCHEDULE_2026)
  .map((className) => ({
    className,
    grade: parseInt(className, 10),
    letter: className.replace(/^\d+/, ''),
    defaultShift: (SECOND_SHIFT_CLASSES.includes(className) ? '2' : '1') as '1' | '2',
  }))
  .sort((a, b) => a.grade - b.grade || a.letter.localeCompare(b.letter, 'ru'));
