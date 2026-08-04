import type { ChapterInfo } from './types.js';

export const CHAPTERS: readonly ChapterInfo[] = [
  { id: 'ch1', number: 1, title: 'Chemical Reactions and Equations', subject: 'chemistry' },
  { id: 'ch2', number: 2, title: 'Acids, Bases and Salts', subject: 'chemistry' },
  { id: 'ch3', number: 3, title: 'Metals and Non-metals', subject: 'chemistry' },
  { id: 'ch4', number: 4, title: 'Carbon and its Compounds', subject: 'chemistry' },
  { id: 'ch5', number: 5, title: 'Life Processes', subject: 'biology' },
  { id: 'ch6', number: 6, title: 'Control and Coordination', subject: 'biology' },
  { id: 'ch7', number: 7, title: 'How do Organisms Reproduce?', subject: 'biology' },
  { id: 'ch8', number: 8, title: 'Heredity', subject: 'biology' },
  { id: 'ch9', number: 9, title: 'Light — Reflection and Refraction', subject: 'physics' },
  { id: 'ch10', number: 10, title: 'The Human Eye and the Colourful World', subject: 'physics' },
  { id: 'ch11', number: 11, title: 'Electricity', subject: 'physics' },
  { id: 'ch12', number: 12, title: 'Magnetic Effects of Electric Current', subject: 'physics' },
  { id: 'ch13', number: 13, title: 'Our Environment', subject: 'biology' },
];

export function chapterById(id: string): ChapterInfo | undefined {
  return CHAPTERS.find((c) => c.id === id);
}
