import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { type ReactNode, type RefObject, useCallback, useRef } from 'react'
import { useBackToClose } from './back'
import { Button, IconButton } from './button'
import { cx } from './cx'

/**
 * Sets `--keyboard` on browsers that draw the on-screen keyboard over the page: how much of the page it covers. It also
 * covers the room at the bottom of an iPhone, so take it off `env(safe-area-inset-bottom)`.
 */
export function aboveKeyboard(node: HTMLElement) {
  const view = window.visualViewport
  if (!view) return
  const place = () => {
    const covered = view.scale > 1 ? 0 : innerHeight - view.height - view.offsetTop
    node.style.setProperty('--keyboard', `${Math.max(0, Math.round(covered))}px`)
  }
  place()
  view.addEventListener('resize', place)
  view.addEventListener('scroll', place)
  return () => {
    view.removeEventListener('resize', place)
    view.removeEventListener('scroll', place)
  }
}

/** What had the focus before each sheet opened. */
const openers = new WeakMap<Element, Element | null>()

/**
 * Where the focus goes when a sheet closes. If it was opened from another sheet that is gone by now, such as a
 * menu, it is what opened that one.
 */
function wayBack(sheet: Element | null): Element | null {
  const opener = sheet && (openers.get(sheet) ?? null)
  const from = opener?.closest('[data-raised]') ?? null
  const isGone = !opener?.isConnected || from?.getAttribute('data-state') === 'closed'
  return from && isGone ? wayBack(from) : opener
}

export type SheetProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children?: ReactNode
  /** Buttons that stay in view while the content scrolls. */
  footer?: ReactNode
  /** What gets focus first. Without it the sheet itself does, and no keyboard pops up. */
  initialFocus?: RefObject<HTMLElement | null>
}

/** What every raised layer does: Back closes it, the keyboard doesn't cover it, the focus returns. */
function useRaised(
  open: boolean,
  onClose: () => void,
  initialFocus?: RefObject<HTMLElement | null>,
) {
  const sheet = useRef<HTMLDivElement>(null)
  const ref = useCallback((node: HTMLDivElement | null) => {
    sheet.current = node
    if (node) return aboveKeyboard(node)
  }, [])
  useBackToClose(open, onClose)
  return {
    ref,
    'aria-modal': true,
    'data-raised': true,
    onOpenAutoFocus: (event: Event) => {
      event.preventDefault()
      const before = document.activeElement
      if (sheet.current && !sheet.current.contains(before)) openers.set(sheet.current, before)
      ;(initialFocus?.current ?? sheet.current)?.focus({ preventScroll: true })
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      const back = wayBack(event.currentTarget as Element)
      if (back instanceof HTMLElement) back.focus({ preventScroll: true })
    },
    onInteractOutside: (event: { target: EventTarget | null; preventDefault: () => void }) => {
      // Tapping Undo in a toast must not also close the sheet under it.
      if ((event.target as Element).closest('[data-toast]')) event.preventDefault()
    },
  } as const
}

const Scrim = () => (
  <Dialog.Overlay className="fixed inset-0 z-20 bg-scrim data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
)

type PanelProps = Pick<SheetProps, 'open' | 'onClose' | 'title' | 'initialFocus'> & {
  children: ReactNode
}

/**
 * For finding things: the whole screen on a phone, and near the top of a wide window, so that it stays still
 * while what it lists grows and shrinks. The title is only read aloud. It lays out its own inside.
 */
export function Panel({ open, onClose, title, initialFocus, children }: PanelProps) {
  const raised = useRaised(open, onClose, initialFocus)
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Scrim />
        <Dialog.Content
          {...raised}
          aria-describedby={undefined}
          className="fixed inset-x-0 top-0 bottom-(--keyboard,0px) z-20 mx-auto flex flex-col overflow-hidden bg-bg pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-ink outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-rise-in desk:top-[12dvh] desk:bottom-auto desk:max-h-[min(38rem,76dvh)] desk:w-[calc(100%-2rem)] desk:max-w-xl desk:rounded-lg desk:px-0 desk:pt-0 desk:shadow-float"
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

type FrameProps = SheetProps & { role?: 'dialog' | 'alertdialog'; closeButton?: boolean }

function Frame({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  initialFocus,
  role = 'dialog',
  closeButton = true,
}: FrameProps) {
  const raised = useRaised(open, onClose, initialFocus)
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Scrim />
        <Dialog.Content
          {...raised}
          role={role}
          className="fixed inset-x-0 bottom-(--keyboard,0px) z-20 mx-auto max-h-[calc(100dvh-var(--keyboard,0px)-env(safe-area-inset-top)-1.5rem)] w-full max-w-lg scroll-py-20 overflow-y-auto overscroll-contain rounded-t-lg bg-bg text-ink shadow-float outline-none data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in desk:inset-y-0 desk:my-auto desk:h-fit desk:max-h-[calc(100dvh-5rem)] desk:rounded-lg desk:data-[state=closed]:animate-fade-out desk:data-[state=open]:animate-rise-in"
        >
          <header className="sheet-edge top-0 flex items-start justify-between gap-2 pt-4 pr-3 pb-3 pl-pad-lg">
            <Dialog.Title className="min-w-0 text-balance break-words py-2.5 font-bold text-title">
              {title}
            </Dialog.Title>
            {closeButton && <IconButton icon={X} label="Close" onClick={onClose} />}
          </header>
          <div
            className={cx(
              'px-pad-lg',
              footer ? 'pb-2' : 'pb-[max(1.5rem,env(safe-area-inset-bottom)-var(--keyboard,0px))]',
            )}
          >
            {description && (
              <Dialog.Description className="pb-4 text-muted">{description}</Dialog.Description>
            )}
            {children}
          </div>
          {footer && (
            <footer className="sheet-edge bottom-0 flex flex-col gap-2 px-pad-lg pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom)-var(--keyboard,0px))] desk:flex-row desk:justify-end">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Slides up from the bottom on a phone and sits in the middle on a desktop. */
export const Sheet = (props: SheetProps) => <Frame {...props} />

type ConfirmSheetProps = {
  open: boolean
  /** Cancel, Escape, the back button, or a tap outside. */
  onClose: () => void
  onConfirm: () => void
  /** The question, such as "Delete this goal?" */
  title: string
  /** What will happen, in one or two sentences. */
  children: ReactNode
  /** The action itself, such as "Delete goal". Never just "Yes". */
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
}

/** Asks before something that can't be undone. Focus starts on Cancel. */
export function ConfirmSheet({
  children,
  onConfirm,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger,
  loading,
  ...sheet
}: ConfirmSheetProps) {
  const cancel = useRef<HTMLButtonElement>(null)
  return (
    <Frame
      {...sheet}
      role="alertdialog"
      closeButton={false}
      initialFocus={cancel}
      description={children}
      footer={
        <>
          <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button ref={cancel} variant="quiet" onClick={sheet.onClose}>
            {cancelLabel}
          </Button>
        </>
      }
    />
  )
}
