import a1 from '../content/course/a1.json'
import a2 from '../content/course/a2.json'
import type { Section } from './course'

/** The path, in order. New sections are appended here as they are written. */
export const SECTIONS: Section[] = [a1, a2] as Section[]
