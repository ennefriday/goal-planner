/** Examples for the welcome. Each goal ends "One day I'll…", and its habit is a first step of about two minutes. */
import type { AreaColour, TimeOfDay } from './welcome'

interface Pair {
  goal: string
  habit: string
  when: TimeOfDay
}

const pair = (goal: string, habit: string, when: TimeOfDay): Pair => ({ goal, habit, when })

export const IDEAS: Record<AreaColour, readonly [Pair, Pair, Pair]> = {
  health: [
    pair('run 5 km without stopping', 'Walk around the block', 'morning'),
    pair('eat lunch at the top of a mountain', 'Take the stairs', 'any'),
    pair('touch my toes again', 'Stretch for two minutes', 'evening'),
  ],
  education: [
    pair('hold a conversation in a new language', 'Learn one new word', 'morning'),
    pair('finish the course I keep putting off', 'Open my notes for two minutes', 'evening'),
    pair('read a whole shelf of books', 'Read two pages', 'evening'),
  ],
  career: [
    pair('give a talk without reading my notes', 'Explain one idea out loud', 'afternoon'),
    pair('lead a team of my own', 'Thank someone I work with', 'afternoon'),
    pair('do work I’m proud to talk about', 'Write down what went well today', 'evening'),
  ],
  business: [
    pair('open a shop with my name on the door', 'Write down one idea', 'morning'),
    pair('sell something I made to a stranger', 'Show my work to one person', 'afternoon'),
    pair('be my own boss', 'Do one small thing for my business', 'morning'),
  ],
  financial: [
    pair('know where all my money goes', 'Note what I spent today', 'evening'),
    pair('take a big trip that’s already paid for', 'Put a coin in the trip jar', 'evening'),
    pair('keep all my papers in one place', 'File one receipt', 'any'),
  ],
  relationships: [
    pair('cook Sunday lunch for everyone I love', 'Send one message to say hello', 'afternoon'),
    pair('be the friend people call first', 'Ask someone how their day was', 'evening'),
    pair('get the whole family in one photo', 'Call home', 'evening'),
  ],
  spiritual: [
    pair('start my days without rushing', 'Sit quietly for two minutes', 'morning'),
    pair('spend a whole day in silence', 'Step outside and just listen', 'evening'),
    pair('know the words I live by', 'Read a few lines that matter to me', 'morning'),
  ],
  mental: [
    pair('fill a notebook with my own thoughts', 'Write one honest sentence', 'evening'),
    pair('say no without explaining why', 'Take ten slow breaths', 'morning'),
    pair('spend a weekend without my phone', 'Leave my phone in another room', 'evening'),
  ],
  personal: [
    pair('play a whole song on the guitar', 'Pick up the guitar', 'evening'),
    pair('see the northern lights', 'Look up one place I want to go', 'any'),
    pair('eat tomatoes I grew myself', 'Water one plant', 'morning'),
  ],
  others: [
    pair('make something with my own hands', 'Sketch for two minutes', 'any'),
    pair('clear out the room we never use', 'Put one thing back in its place', 'evening'),
    pair('be good neighbours with my whole street', 'Greet someone new', 'any'),
  ],
}

const SHOWN = 3
const USUAL: readonly AreaColour[] = ['health', 'education', 'relationships']

export interface GoalIdea {
  area: AreaColour
  words: string
}
export interface HabitIdea extends GoalIdea {
  when: TimeOfDay
}

/** One from each area in turn, so every area that was chosen has its say. */
const inTurn = (areas: readonly AreaColour[]) =>
  [0, 1, 2].flatMap((n) =>
    (areas.length ? areas : USUAL).flatMap((area) => {
      const found = IDEAS[area][n]
      return found ? [{ area, ...found }] : []
    }),
  )

const asHabit = ({ area, habit, when }: Pair & { area: AreaColour }) => ({
  area,
  words: habit,
  when,
})

/** Three ends for "One day I'll…" */
export const goalIdeas = (areas: readonly AreaColour[]): GoalIdea[] =>
  inTurn(areas)
    .slice(0, SHOWN)
    .map(({ area, goal }) => ({ area, words: goal }))

/** Three habits that fit the goal, the one that belongs to it first. Without a goal, that fit the areas. */
export function habitIdeas(
  areas: readonly AreaColour[],
  goal: { words: string; area: AreaColour | null } | null,
): HabitIdea[] {
  const all = inTurn(goal?.area ? [goal.area] : areas)
  const own = all.filter((idea) => idea.goal === goal?.words.trim())
  return [...own, ...all.filter((idea) => !own.includes(idea))].slice(0, SHOWN).map(asHabit)
}
