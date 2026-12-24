import type { LinkOption, LinkType } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import { allLines, findLines, type Line, openLines, wayTo } from '@goalwren/domain'
import { AreaIcon, Button, cx, FieldError, TextField } from '@goalwren/ui/components'
import { Check } from 'lucide-react'
import { useId, useState } from 'react'
import { areaOf } from '../habits/area'
import { useKept } from '../kept'

/** What an item sits under. Null is standalone. */
export type Parent<T extends LinkType = LinkType> = { type: T; id: string } | null

type BelongsToProps<T extends LinkType> = {
  value: Parent<T>
  onChange: (parent: Parent<T>) => void
  /** What may be chosen. A plan can only sit under a goal, for example. */
  types: readonly T[]
  error?: string
}

/** With more than this, the list starts short and can be searched. */
const FEW = 7

const KINDS: Record<LinkType, string> = {
  goals: 'Goal',
  plans: 'Plan',
  milestones: 'Milestone',
  tasks: 'Task',
}

/** The tree to choose from. It keeps the last one while the next is read, so the list never blinks. */
function useTree(types: readonly LinkType[], value: Parent): LinkOption[] | undefined {
  const { value: tree } = useLive(
    (data) => data.links.tree(types, value?.id),
    [types.join(), value?.id],
  )
  return useKept(tree)
}

/** What something belongs to in words, such as "Get fit › Winter plan". For the line of a closed form part. */
export function useBelongsWords(value: Parent, types: readonly LinkType[]): string {
  const tree = useTree(types, value)
  if (!value) return 'Nothing'
  const way = wayTo(tree ?? [], value.id)
  return way.map(({ title }) => title).join(' › ')
}

/** Chooses the goal, plan, milestone or task that something belongs to. It can always be left empty. */
export function BelongsTo<T extends LinkType>({
  value,
  onChange,
  types,
  error,
}: BelongsToProps<T>) {
  const tree = useTree(types, value)
  const [typed, setTyped] = useState('')
  const [all, setAll] = useState(false)
  const name = useId()
  if (!tree) return null

  const many = allLines(tree).length > FEW
  const searching = many && typed.trim() !== ''
  const lines = searching
    ? findLines(tree, typed)
    : openLines(tree, value?.id ?? null, all ? undefined : FEW)
  const more = !searching && !all ? tree.length - lines.filter(({ depth }) => !depth).length : 0
  const firstLoose = lines.findIndex(({ item, depth }) => depth === 0 && item.type !== 'goals')

  const choose = (item: LinkOption | null) => {
    // The tree has only the types that were asked for.
    onChange(item && { type: item.type as T, id: item.id })
    // Back to the tree, now open at the chosen one.
    setTyped('')
  }

  return (
    <div className="flex flex-col gap-3">
      {tree.length === 0 && (
        <p className="text-label text-muted">There are no goals yet. You can link it later.</p>
      )}
      {many && (
        <TextField
          type="search"
          label="Search"
          enterKeyHint="search"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            // Enter would send the form around it.
            if (event.key === 'Enter') event.preventDefault()
          }}
        />
      )}
      <fieldset className="min-w-0">
        <legend className="sr-only">Belongs to</legend>
        {!searching && tree.length > 0 && (
          <Choice name={name} checked={!value} onChoose={() => choose(null)}>
            <span className="font-semibold">Nothing</span>
          </Choice>
        )}
        {lines.map((line, index) => (
          <div key={line.item.id}>
            {!searching && index === firstLoose && index > 0 && (
              <p className="pt-3 pb-1 font-semibold text-label text-muted">Without a goal</p>
            )}
            <Choice
              name={name}
              checked={value?.id === line.item.id}
              depth={searching ? 0 : line.depth}
              onChoose={() => choose(line.item)}
            >
              <Named line={line} searching={searching} />
            </Choice>
          </div>
        ))}
      </fieldset>
      {searching && lines.length === 0 && (
        <p role="status" className="text-muted">
          Nothing by that name.
        </p>
      )}
      {more > 0 && (
        <Button variant="quiet" onClick={() => setAll(true)}>
          Show {more} more
        </Button>
      )}
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}

function Named({
  line: { item, above },
  searching,
}: {
  line: Line<LinkOption>
  searching: boolean
}) {
  const { area, areaName, areaIcon } = areaOf(item.area)
  const kind = item.type !== 'goals' && KINDS[item.type]
  const detail = searching ? [kind, ...above.slice(-1)].filter(Boolean).join(' in ') : kind
  return (
    <>
      {(item.type === 'goals' || searching) && (
        <span
          data-area={area}
          className="grid size-8 shrink-0 place-items-center rounded-sm bg-area-tint"
        >
          <AreaIcon area={area} icon={areaIcon} label={areaName} size="sm" />
        </span>
      )}
      <span className="min-w-0">
        <span className="line-clamp-2 break-words font-semibold leading-snug">{item.title}</span>
        {detail && <span className="block break-words text-label text-muted">{detail}</span>}
      </span>
    </>
  )
}

type ChoiceProps = {
  name: string
  checked: boolean
  onChoose: () => void
  depth?: number
  children: React.ReactNode
}

const INDENT = ['pl-3', 'pl-7', 'pl-11', 'pl-15']

/** One line of the list. A real radio button lies over it, so arrow keys and screen readers just work. */
const Choice = ({ name, checked, onChoose, depth = 0, children }: ChoiceProps) => (
  <label
    className={cx(
      'pressable focus-ring-within flex min-h-12 items-center gap-3 rounded-sm py-1.5 pr-3 has-checked:bg-surface',
      INDENT[Math.min(depth, INDENT.length - 1)],
    )}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      onChange={onChoose}
      className="absolute inset-0 z-1 size-full cursor-pointer appearance-none outline-none"
    />
    {children}
    {checked && <Check aria-hidden className="ml-auto size-5 shrink-0" strokeWidth={2.6} />}
  </label>
)
