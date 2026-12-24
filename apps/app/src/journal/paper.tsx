import type { Entry, EntryText } from '@goalwren/data'
import { toast } from '@goalwren/ui/components'
import { EditorContent, useEditor } from '@tiptap/react'
import { type Ref, useImperativeHandle, useState } from 'react'
import { extensions, isReadable, textOf } from './schema'
import { Toolbar } from './toolbar'

type Text = Pick<Entry, 'body' | 'plainText'>

export interface PaperHandle {
  focus: () => void
  /** Puts another text on the page, such as one that was written on another device. */
  show: (text: Text) => void
}

type PaperProps = {
  /** The text at first. After that the page has its own. */
  text: Text
  /** Ready to type at once. */
  autoFocus?: boolean
  onChange: (read: () => Omit<EntryText, 'title'>) => void
  ref?: Ref<PaperHandle>
}

const full = () => toast('An entry holds about 95,000 characters. Put the rest in a second one.')

const EXTENSIONS = extensions(full)
const EDITOR_PROPS = {
  attributes: {
    class: 'journal-text min-h-[50dvh] pb-24',
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': 'Text',
  },
  // The line being written stays clear of the bar below it.
  scrollThreshold: { top: 80, bottom: 80, left: 0, right: 0 },
  scrollMargin: { top: 80, bottom: 80, left: 0, right: 0 },
}

/** The page someone writes on, with its bar of text styles. */
export function Paper({ text: first, autoFocus = false, onChange, ref }: PaperProps) {
  const [text, setText] = useState(first)
  const readable = !text.body || isReadable(text.body)
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: readable ? text.body : null,
    autofocus: autoFocus ? 'end' : false,
    injectCSS: false,
    editorProps: EDITOR_PROPS,
    onUpdate: ({ editor }) => onChange(() => textOf(editor)),
  })

  useImperativeHandle(ref, () => ({
    focus: () => editor.commands.focus('start'),
    show: (next) => {
      setText(next)
      if (!next.body || !isReadable(next.body)) return
      if (JSON.stringify(next.body) === JSON.stringify(editor.getJSON())) return
      const { from } = editor.state.selection
      editor.commands.setContent(next.body, { emitUpdate: false })
      // The cursor stays about where it was.
      editor.commands.setTextSelection(Math.min(from, editor.state.doc.content.size))
    },
  }))

  // Written by a newer version of the app. Opened here, it would lose what this one doesn't know.
  if (!readable) {
    return (
      <>
        <p className="mb-5 rounded-md bg-surface p-pad-md font-semibold">
          This was written with a newer Goalwren. Update the app to change it.
        </p>
        <p className="journal-text whitespace-pre-line">{text.plainText}</p>
      </>
    )
  }
  return (
    <>
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </>
  )
}
