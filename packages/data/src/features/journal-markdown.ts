import { type Day, dayWords, MOODS } from '@goalwren/domain'

/** A piece of a journal entry's text, as the editor keeps it. */
interface Node {
  type?: string
  text?: string
  marks?: { type: string }[]
  attrs?: Record<string, unknown>
  content?: Node[]
}

export interface JournalText {
  day: Day
  title: string | null
  mood: number | null
  tags: string[]
  body: object | null
  plainText: string | null
  /** The second version of an entry that was edited on two devices. */
  otherVersion: boolean
}

const inline = (nodes: Node[] = []): string =>
  nodes
    .map((node) => {
      if (node.type === 'hardBreak') return '\\\n'
      if (node.text === undefined) return inline(node.content)
      const sign = (node.marks ?? [])
        .map((mark) => (mark.type === 'bold' ? '**' : mark.type === 'italic' ? '*' : ''))
        .join('')
      // Spaces stay outside the signs, or they would not count.
      const [, before = '', words = '', after = ''] = /^(\s*)(.*?)(\s*)$/s.exec(node.text) ?? []
      return words && sign ? `${before}${sign}${words}${sign}${after}` : node.text
    })
    .join('')

const indent = (text: string, mark: string) =>
  text
    .split('\n')
    .map((line, index) => `${index === 0 ? mark : ' '.repeat(mark.length)}${line}`.trimEnd())
    .join('\n')

function block(node: Node): string {
  const parts = node.content ?? []
  switch (node.type) {
    case 'paragraph':
      return inline(parts)
    case 'heading':
      // Days are level 2 and titles level 3, so headings in the text come below.
      return `${node.attrs?.level === 3 ? '#####' : '####'} ${inline(parts)}`
    case 'blockquote':
      return blocks(parts)
        .split('\n')
        .map((line) => `> ${line}`.trimEnd())
        .join('\n')
    case 'bulletList':
    case 'orderedList':
    case 'taskList': {
      const { start } = node.attrs ?? {}
      const first = Number.isInteger(start) ? Number(start) : 1
      return parts
        .map((item, index) => {
          const mark =
            node.type === 'orderedList'
              ? `${first + index}. `
              : node.type === 'taskList'
                ? `- [${item.attrs?.checked ? 'x' : ' '}] `
                : '- '
          return indent(blocks(item.content, '\n'), mark)
        })
        .join('\n')
    }
    default:
      return node.text ?? blocks(parts)
  }
}

const blocks = (nodes: Node[] = [], between = '\n\n'): string => nodes.map(block).join(between)

/** Without formatted text, or when it isn't what the editor writes, the plain words. One entry must not stop an export. */
function textOf({ body, plainText }: JournalText): string {
  try {
    const text = blocks((body as Node | null)?.content)
    if (text.trim()) return text.trim()
  } catch (error) {
    console.error('Export', error)
  }
  return (plainText ?? '').trim()
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** The journal as text anyone can read, oldest first. Entries arrive already in order. */
export function journalMarkdown(entries: JournalText[], locale?: string): string {
  let day = ''
  const parts = ['# Journal']
  for (const entry of entries) {
    if (entry.day !== day) {
      day = entry.day
      const words = dayWords(
        entry.day,
        { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
        locale,
      )
      parts.push(`## ${words}`)
    }
    if (entry.title) parts.push(`### ${entry.title}`)
    const about = [
      entry.mood && `Mood: ${capital(MOODS[entry.mood - 1] ?? '')}`,
      entry.tags.length > 0 && `Tags: ${entry.tags.join(', ')}`,
      entry.otherVersion && 'Other version',
    ].filter(Boolean)
    if (about.length > 0) parts.push(`_${about.join(' · ')}_`)
    const text = textOf(entry)
    if (text) parts.push(text)
    // Two entries of one day, without titles, would otherwise read as one.
    parts.push('---')
  }
  if (parts.at(-1) === '---') parts.pop()
  return `${parts.join('\n\n')}\n`
}
