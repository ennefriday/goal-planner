import { aboveKeyboard, cx } from '@goalwren/ui/components'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import {
  Bold,
  Heading,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  Quote,
  Redo2,
  Undo2,
} from 'lucide-react'
import { useCallback } from 'react'

const STYLES: {
  name: string
  label: string
  Icon: LucideIcon
  run: (editor: Editor) => boolean
}[] = [
  {
    name: 'taskList',
    label: 'Checklist',
    Icon: ListChecks,
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    name: 'bulletList',
    label: 'List',
    Icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    name: 'orderedList',
    label: 'Numbered list',
    Icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    name: 'bold',
    label: 'Bold',
    Icon: Bold,
    run: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    name: 'italic',
    label: 'Italic',
    Icon: Italic,
    run: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    name: 'heading',
    label: 'Heading',
    Icon: Heading,
    run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    name: 'blockquote',
    label: 'Quote',
    Icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
]

/** Text styles. On a phone the bar lies on top of the keyboard, elsewhere above the text. */
export function Toolbar({ editor }: { editor: Editor }) {
  const mount = useCallback(
    (node: HTMLElement | null) => (node ? aboveKeyboard(node) : undefined),
    [],
  )
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      on: STYLES.filter(({ name }) => editor.isActive(name)).map(({ name }) => name),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  })
  return (
    <div
      ref={mount}
      role="toolbar"
      aria-label="Text style"
      className="journal-bar fixed inset-x-0 bottom-(--keyboard,0px) z-10 border-line border-t bg-bg pb-[max(0px,env(safe-area-inset-bottom)-var(--keyboard,0px))] desk:sticky desk:top-0 desk:bottom-auto desk:mb-6 desk:border-t-0 desk:border-b desk:pb-0"
    >
      <div className="flex justify-between gap-0.5 overflow-x-auto px-1.5 py-1 desk:justify-start desk:px-0 desk:py-2">
        {STYLES.map(({ name, label, Icon, run }) => (
          <Key
            key={name}
            label={label}
            Icon={Icon}
            on={state.on.includes(name)}
            onPress={() => run(editor)}
          />
        ))}
        <Key
          label="Undo typing"
          Icon={Undo2}
          off={!state.canUndo}
          onPress={() => editor.chain().focus().undo().run()}
        />
        <Key
          label="Redo typing"
          wideOnly
          Icon={Redo2}
          off={!state.canRedo}
          onPress={() => editor.chain().focus().redo().run()}
        />
      </div>
    </div>
  )
}

type KeyProps = {
  label: string
  Icon: LucideIcon
  on?: boolean
  off?: boolean
  /** Left out on a phone, where the bar is just wide enough for the rest. */
  wideOnly?: boolean
  onPress: () => void
}

const Key = ({ label, Icon, on, off, wideOnly, onPress }: KeyProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    aria-pressed={on}
    aria-disabled={off || undefined}
    // The text keeps the focus, so the keyboard stays where it is.
    onPointerDown={(event) => event.preventDefault()}
    onMouseDown={(event) => event.preventDefault()}
    onClick={off ? undefined : onPress}
    className={cx(
      'pressable grid size-11 shrink-0 place-items-center rounded-md aria-disabled:cursor-default aria-disabled:opacity-40',
      on && 'bg-primary text-on-primary',
      wideOnly && 'max-desk:hidden',
    )}
  >
    <Icon aria-hidden className="size-5.5" strokeWidth={2.2} />
  </button>
)
