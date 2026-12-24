import {
  type EntryStart,
  type EntryText,
  type EntryWithTags,
  InputError,
  startWriting,
  type TagUse,
} from '@goalwren/data'
import { useData, useLive, useToday } from '@goalwren/data/react'
import { type Day, MOODS } from '@goalwren/domain'
import {
  buttonClass,
  cx,
  EmptyState,
  ErrorState,
  IconButton,
  Loading,
  Skeleton,
  toast,
} from '@goalwren/ui/components'
import { Link, useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft, ChevronDown, CircleAlert, Copy } from 'lucide-react'
import {
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { MoodFace } from '../check-in/moods'
import { useKept } from '../kept'
import { showProblem } from '../problem'
import { Screen } from '../shell/screen'
import { DELETE, Menu } from '../steps/menu'
import { useWishes } from '../wishes'
import { type Details, DetailsSheet } from './details-sheet'
import { Paper } from './load-paper'
import type { PaperHandle } from './paper'
import { VersionsSheet } from './versions-sheet'
import { dayTitle, weekTitle } from './words'

type EntryPageProps = {
  id: string
  /** The entry doesn't exist yet. Its first words make it. */
  isNew: boolean
  mood?: number
  /** It looks back on the week that starts on this day, and is named after it. */
  week?: Day
  /** Called once, when a new entry exists. */
  onMade: () => void
}

export function EntryPage({ id, ...rest }: EntryPageProps) {
  const today = useToday()
  const [tries, setTries] = useState(0)
  const { value, error } = useLive((data) => data.journal.get(id), [id, tries])
  // Once it is open it stays open. What arrives later goes through the sitting, which protects the text.
  const [opened, setOpened] = useState(rest.isNew)
  if (value && !opened) setOpened(true)
  // Deleted on another device while it is open here: its details stay as they were, and writing on brings it back.
  const item = useKept(value ?? undefined) ?? null
  if (opened && today && (item || value !== undefined)) {
    return <Sitting id={id} item={item} today={today} {...rest} />
  }
  return (
    <Frame>
      {error ? (
        <ErrorState title="This entry couldn’t open" onRetry={() => setTries(tries + 1)}>
          Nothing is lost. It is still on this device.
        </ErrorState>
      ) : value === null ? (
        <EmptyState
          action={
            <Link to="/journal" className={buttonClass()}>
              Go to your journal
            </Link>
          }
        >
          This entry was deleted. For 30 days you can bring it back from the trash, in Settings.
        </EmptyState>
      ) : (
        <Loading>
          <div className="flex flex-col gap-4 pt-4">
            <Skeleton shape="title" />
            <Skeleton />
            <Skeleton />
          </div>
        </Loading>
      )}
    </Frame>
  )
}

/** Not called by the entry's title: the window's name is seen in places where the journal must not be. */
function Frame({
  status,
  menu,
  children,
}: {
  status?: ReactNode
  menu?: ReactNode
  children: ReactNode
}) {
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  return (
    <Screen
      title="Journal entry"
      writing
      bar={
        <div className="-mx-2.5 flex items-center gap-2 pb-2">
          <IconButton
            icon={ArrowLeft}
            label="Back"
            onClick={() => (canGoBack ? router.history.back() : navigate({ to: '/journal' }))}
          />
          <p role="status" className="min-w-0 flex-1 text-label text-muted">
            {status}
          </p>
          {menu}
        </div>
      }
    >
      {children}
    </Screen>
  )
}

type SittingProps = EntryPageProps & { item: EntryWithTags | null; today: Day }

/** One sitting at an entry: it saves by itself, and what someone types is never replaced or lost. */
function Sitting({ id, item, today, mood, week, onMade }: SittingProps) {
  const { journal, trash } = useData()
  const navigate = useNavigate()
  const paper = useRef<PaperHandle>(null)
  const [first] = useState(item?.entry ?? null)
  const [title, setTitle] = useState(first?.title ?? (week ? weekTitle(week) : ''))
  /** The words as they are now, for a save that happens after the page has gone. */
  const now = useRef({
    title,
    read: (): Omit<EntryText, 'title'> => ({
      body: { ...first?.body },
      plainText: first?.plainText ?? '',
    }),
  })
  const [writing] = useState(() =>
    startWriting(journal, {
      id,
      entry: first,
      start: { ...(mood && { mood }), ...(week && { kind: 'reflection' }) },
      onNewText: (next) => {
        setTitle(next.title ?? '')
        now.current.title = next.title ?? ''
        paper.current?.show(next)
      },
    }),
  )
  const { saving, problem, exists, start } = useSyncExternalStore(writing.subscribe, writing.state)
  const { wishes, ask } = useWishes<EntryStart>(item)
  const wished = wishes.details?.value
  const [details, setDetails] = useState(false)
  const [versions, setVersions] = useState(false)

  useEffect(() => writing.stored(item?.entry ?? null), [writing, item])

  // Leaving in every way there is: another screen, another app, closing, signing out, the lock.
  useEffect(() => {
    const save = () => void writing.flush()
    const hide = () => {
      if (document.visibilityState === 'hidden') save()
    }
    document.addEventListener('visibilitychange', hide)
    addEventListener('pagehide', save)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      removeEventListener('pagehide', save)
      void writing.close()
    }
  }, [writing])

  const made = useEffectEvent(onMade)
  useEffect(() => {
    if (exists && !first) made()
  }, [exists, first])

  const changed = useCallback(
    () => writing.changed(() => ({ title: now.current.title, ...now.current.read() })),
    [writing],
  )

  const remove = async () => {
    try {
      await writing.flush()
      await journal.trash(id)
      await navigate({ to: '/journal' })
      toast('Entry deleted', {
        onUndo: () => void trash.restore('journal_entries', id).catch(showProblem),
      })
    } catch (error) {
      showProblem(error)
    }
  }

  const tags = useTags()
  const shown: Details = {
    day: item?.entry.day ?? start.day ?? today,
    mood: item ? item.entry.mood : (start.mood ?? null),
    kind: item?.entry.kind ?? start.kind ?? 'daily',
    goalId: item ? item.entry.goalId : (start.goalId ?? null),
    tagIds: item ? item.tags.map((tag) => tag.id) : (start.tagIds ?? []),
    ...wished,
  }
  const tooLong = problem instanceof InputError

  return (
    <Frame
      status={saving === 'saving' ? 'Saving…' : saving === 'saved' ? 'Saved' : ''}
      menu={
        exists && (
          <Menu label="Entry actions" items={[{ ...DELETE, onSelect: () => void remove() }]} />
        )
      }
    >
      <div data-writing>
        {saving === 'failed' && (
          <p role="alert" className="mb-5 flex gap-3 rounded-md bg-surface p-pad-md font-semibold">
            <CircleAlert aria-hidden className="size-6 shrink-0" strokeWidth={2.2} />
            <span className="min-w-0">
              {tooLong
                ? `${problem.message}. Move a part of it to a new entry, and the rest is saved.`
                : 'Your last words aren’t saved yet. Goalwren keeps trying. Stay here until it works.'}
            </span>
          </p>
        )}
        {item?.hasOtherVersion && (
          <section
            aria-label="Two versions"
            className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-surface py-2 pr-2 pl-pad-md"
          >
            <Copy aria-hidden className="size-5 shrink-0" strokeWidth={2} />
            <p className="min-w-40 flex-1 py-1 font-semibold text-label">
              This was changed on two devices. Both texts are kept.
            </p>
            <button
              type="button"
              onClick={() => void writing.flush().then(() => setVersions(true))}
              className="pressable min-h-11 rounded-sm px-3 font-bold underline decoration-2 underline-offset-4"
            >
              Compare
            </button>
          </section>
        )}
        <DetailsLine
          details={shown}
          today={today}
          tags={tags}
          goal={item?.goal ?? null}
          onOpen={() => setDetails(true)}
        />
        <textarea
          aria-label="Title"
          placeholder="Title"
          rows={1}
          maxLength={300}
          value={title}
          onChange={(event) => {
            const next = event.target.value.replaceAll('\n', ' ')
            setTitle(next)
            now.current.title = next
            changed()
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            paper.current?.focus()
          }}
          className="field-sizing-content mt-3 mb-3 block w-full resize-none bg-transparent font-bold text-heading leading-tight caret-ink outline-none placeholder:text-muted placeholder:opacity-100"
        />
        <Suspense
          fallback={
            <Loading>
              <Skeleton />
            </Loading>
          }
        >
          <Paper
            ref={paper}
            text={{ body: first?.body ?? null, plainText: first?.plainText ?? '' }}
            autoFocus={!first}
            onChange={(read) => {
              now.current.read = read
              changed()
            }}
          />
        </Suspense>
      </div>
      <DetailsSheet
        open={details}
        onClose={() => setDetails(false)}
        details={shown}
        onChange={(patch) =>
          void ask('details', { ...wished, ...patch }, () => writing.describe(patch))
        }
      />
      <VersionsSheet id={id} open={versions} onClose={() => setVersions(false)} />
    </Frame>
  )
}

const useTags = (): TagUse[] => useLive((data) => data.journal.tagUse(), []).value ?? []

type DetailsLineProps = {
  details: Details
  today: Day
  tags: TagUse[]
  goal: string | null
  onOpen: () => void
}

/** The day, mood, tags and goal in one line, and the one button that changes them. */
function DetailsLine({ details, today, tags, goal, onOpen }: DetailsLineProps) {
  const { day, mood, kind, tagIds } = details
  const names = tags.filter((tag) => tagIds.includes(tag.id)).map((tag) => tag.name)
  const words = [
    dayTitle(day, today),
    kind === 'reflection' && 'Reflection',
    ...names,
    goal,
  ].filter(Boolean)
  const bare = mood === null && words.length === 1
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      className="pressable -mx-2 flex min-h-11 max-w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-label"
    >
      {mood !== null && (
        <>
          <MoodFace mood={mood} className="size-5" />
          <span className="sr-only">Mood: {MOODS[mood - 1]}.</span>
        </>
      )}
      <span className="min-w-0 break-words font-semibold">
        {words.join(' · ')}
        <span className={cx('font-medium text-muted', !bare && 'sr-only')}>
          {' '}
          · Add mood or tags
        </span>
      </span>
      <ChevronDown aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={2.2} />
    </button>
  )
}
