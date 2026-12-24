/** What an entry can hold. Everything else is left out of what is pasted, and only its words stay. */

import type { EntryText } from '@goalwren/data'
import { type Editor, Extension, getSchema, textblockTypeInputRule } from '@tiptap/core'
import { Blockquote } from '@tiptap/extension-blockquote'
import { Bold } from '@tiptap/extension-bold'
import { Document } from '@tiptap/extension-document'
import { HardBreak } from '@tiptap/extension-hard-break'
import { Heading } from '@tiptap/extension-heading'
import { Italic } from '@tiptap/extension-italic'
import {
  BulletList,
  ListItem,
  ListKeymap,
  OrderedList,
  TaskItem,
  TaskList,
} from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { Text } from '@tiptap/extension-text'
import { Placeholder, UndoRedo } from '@tiptap/extensions'
import { Plugin } from '@tiptap/pm/state'

/** The storage takes 100,000 characters. This counts line breaks and list items too, so it stays under that. */
export const MOST_SIZE = 95_000

/** Stops at the limit instead of taking in words that couldn't be saved. */
const Limit = Extension.create<{ onFull: () => void }>({
  name: 'limit',
  addOptions: () => ({ onFull: () => {} }),
  addProseMirrorPlugins() {
    return [
      new Plugin({
        filterTransaction: (change, before) => {
          const size = change.doc.content.size
          if (size <= MOST_SIZE || size <= before.doc.content.size) return true
          this.options.onFull()
          return false
        },
      }),
    ]
  },
})

// The entry's own title is the first heading, so two smaller ones are left for the text.
const Headings = Heading.extend({
  parseHTML: () =>
    [1, 2, 3, 4, 5, 6].map((level) => ({ tag: `h${level}`, attrs: { level: level < 3 ? 2 : 3 } })),
  addInputRules() {
    return [
      textblockTypeInputRule({ find: /^#\s$/, type: this.type, getAttributes: { level: 2 } }),
      textblockTypeInputRule({ find: /^#{2,3}\s$/, type: this.type, getAttributes: { level: 3 } }),
    ]
  },
}).configure({ levels: [2, 3] })

const marks = [
  Document,
  Paragraph,
  Text,
  Bold,
  Italic,
  Headings,
  Blockquote,
  HardBreak,
  BulletList,
  OrderedList,
  ListItem,
  TaskList,
  TaskItem.configure({
    nested: true,
    a11y: { checkboxLabel: (node) => node.firstChild?.textContent || 'Empty line' },
  }),
]

export const extensions = (onFull: () => void) => [
  ...marks,
  ListKeymap,
  UndoRedo,
  Placeholder.configure({ placeholder: 'What’s on your mind?' }),
  Limit.configure({ onFull }),
]

const schema = getSchema(marks)

/** Can this version of the app show and change this text without losing any of it? */
export function isReadable(body: object): boolean {
  try {
    schema.nodeFromJSON(body).check()
    return true
  } catch {
    return false
  }
}

export const textOf = (editor: Editor): Omit<EntryText, 'title'> => ({
  body: editor.getJSON(),
  plainText: editor.getText({ blockSeparator: '\n' }),
})
