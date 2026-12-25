import { AREA_NAMES, AREAS, type Area } from '@goalwren/ui/areas'
import {
  AREA_ICONS,
  AreaIcon,
  Button,
  buttonClass,
  Chips,
  ColourChoice,
  ConfirmSheet,
  Disclosure,
  EmptyState,
  ErrorState,
  IconButton,
  type ItemProps,
  Loading,
  NumberField,
  PasswordField,
  ProgressBar,
  Row,
  RowList,
  SegmentedControl,
  Sheet,
  Skeleton,
  Switch,
  TextArea,
  TextField,
  Tick,
  Tile,
  TileGrid,
  toast,
} from '@goalwren/ui/components'
import { Link } from '@tanstack/react-router'
import { Archive, Pencil, Plus } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Screen } from '../shell/screen'
import { useTheme } from '../theme'

const LONG =
  'Finish the second draft of the scholarship application essay and send it to Mr Adeyemi-Oluwaseunfunmilayo before Friday evening'

const DAY: Omit<ItemProps, 'onToggle'>[] = [
  { area: 'personal', name: 'Wake up', time: '6:00 am', detail: '12 day streak', state: 'done' },
  { area: 'health', name: 'Drink water', time: '6:15 am', detail: '8 glasses', state: 'done' },
  {
    area: 'education',
    name: 'Past questions: algebra',
    time: '10:00 am',
    detail: 'Pass the entrance exam',
    state: 'todo',
  },
  { area: 'mental', name: 'Read 20 minutes', time: '5:00 pm', state: 'todo' },
  { area: 'career', name: 'Send CV', time: 'Yesterday', state: 'overdue', detail: 'New job' },
  { area: 'spiritual', name: 'Evening prayer', time: '9:00 pm', state: 'paused' },
  { area: 'business', name: LONG, time: '9:30 pm', detail: LONG, state: 'todo' },
  { area: 'others', name: 'Donaudampfschifffahrtsgesellschaft', state: 'todo' },
]

const DAYS = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
] as const

const AREA_OPTIONS = AREAS.map((value) => ({
  value,
  label: AREA_NAMES[value],
  icon: AREA_ICONS[value],
}))

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 pb-10">
      <h2 className="font-bold text-title">{title}</h2>
      {children}
    </section>
  )
}

const Line = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
)

function useDay() {
  const [day, setDay] = useState(DAY)
  const toggle = (name: string) =>
    setDay((items) =>
      items.map((item) =>
        item.name === name ? { ...item, state: item.state === 'done' ? 'todo' : 'done' } : item,
      ),
    )
  return { day, toggle }
}

function Items() {
  const { day, toggle } = useDay()
  const [areas, setAreas] = useState<Area[]>([])
  return (
    <>
      <Part title="Tile">
        <TileGrid label="Today as tiles">
          {day.map((item) => (
            <Tile key={item.name} {...item} onToggle={() => toggle(item.name)} />
          ))}
        </TileGrid>
      </Part>
      <Part title="Row">
        <RowList label="Today as rows">
          {day.map((item) => (
            <Row key={item.name} {...item} onToggle={() => toggle(item.name)} />
          ))}
        </RowList>
      </Part>
      <Part title="Counting">
        <Glasses />
      </Part>
      <Part title="Every area">
        <Button
          variant="quiet"
          onClick={() => setAreas(areas.length < AREAS.length ? [...AREAS] : [])}
        >
          {areas.length < AREAS.length ? 'Finish all' : 'Undo all'}
        </Button>
        <TileGrid label="Every area">
          {AREAS.map((area) => (
            <Tile
              key={area}
              area={area}
              name={AREA_NAMES[area]}
              time="7:00 am"
              detail="3 day streak"
              state={areas.includes(area) ? 'done' : 'todo'}
              onToggle={() =>
                setAreas(areas.includes(area) ? areas.filter((a) => a !== area) : [...areas, area])
              }
            />
          ))}
        </TileGrid>
        <Line>
          {AREAS.map((area) => (
            <AreaIcon key={area} area={area} label={AREA_NAMES[area]} />
          ))}
        </Line>
      </Part>
    </>
  )
}

function Glasses() {
  const [count, setCount] = useState(2)
  return (
    <TileGrid label="Counting">
      <Tile
        area="health"
        name="Drink water"
        detail={`${count} of 3 glasses`}
        state={count < 3 ? 'todo' : 'done'}
        adds
        onToggle={() => setCount(count < 3 ? count + 1 : 0)}
      />
    </TileGrid>
  )
}

function Buttons() {
  const [saving, setSaving] = useState(false)
  const save = () => {
    setSaving(true)
    setTimeout(() => setSaving(false), 1500)
  }
  return (
    <Part title="Button">
      <Line>
        <Button loading={saving} onClick={save}>
          Save goal
        </Button>
        <Button variant="quiet" icon={Archive}>
          Archive
        </Button>
        <Button variant="danger">Delete goal</Button>
      </Line>
      <Line>
        <Button loading>Save goal</Button>
        <Button variant="quiet" loading>
          Archive
        </Button>
        <Button variant="danger" loading>
          Delete goal
        </Button>
      </Line>
      <Line>
        <Button disabled>Save goal</Button>
        <Button variant="quiet" disabled>
          Archive
        </Button>
        <IconButton icon={Pencil} label="Edit" />
        <IconButton icon={Pencil} label="Can’t edit" disabled />
      </Line>
      <Button wide icon={Plus}>
        Add your first habit, one you can finish in two minutes
      </Button>
    </Part>
  )
}

function Fields() {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('8')
  const [open, setOpen] = useState(true)
  const [tried, setTried] = useState(false)
  return (
    <Part title="Fields">
      <form
        noValidate
        className="flex max-w-md flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          setTried(true)
        }}
      >
        <TextField
          label="Habit name"
          name="habit"
          placeholder="Read 20 minutes"
          help="Start with something small."
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={tried && !name ? 'Give the habit a name so you can find it.' : undefined}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          defaultValue="ada@example"
          error="This email is missing its ending, such as .com."
        />
        <TextField label="Unit" name="unit" defaultValue="Glasses" disabled />
        <NumberField label="Glasses a day" max={20} value={amount} onChange={setAmount} />
        <Disclosure label="Life area" value="Others" open={open} onToggle={() => setOpen(!open)}>
          <Chips
            label="Colour and icon"
            iconsOnly
            options={AREAS.map((area) => ({ value: area, label: AREA_NAMES[area], area }))}
            value="health"
            onChange={() => {}}
          />
        </Disclosure>
        <PasswordField label="Password" name="password" autoComplete="new-password" />
        <TextArea label="Why it matters" rows={3} name="why" help="Only you can see this." />
        <Button type="submit">Save habit</Button>
      </form>
    </Part>
  )
}

function Choices() {
  const [view, setView] = useState<'tiles' | 'rows'>('tiles')
  const [span, setSpan] = useState<'week' | 'month' | 'year' | 'all'>('week')
  const [days, setDays] = useState<string[]>(['mon', 'wed', 'fri'])
  const [area, setArea] = useState<Area | null>('health')
  const [colour, setColour] = useState<Area | null>(null)
  const [remind, setRemind] = useState(true)
  const [quiet, setQuiet] = useState(false)
  const [steps, setSteps] = useState([true, false])
  return (
    <Part title="Choices">
      <div className="flex max-w-md flex-col gap-6">
        <SegmentedControl
          label="Show Today as"
          options={[
            { value: 'tiles', label: 'Tiles' },
            { value: 'rows', label: 'Rows' },
          ]}
          value={view}
          onChange={setView}
        />
        <SegmentedControl
          label="Time span"
          options={[
            { value: 'week', label: 'Week' },
            { value: 'month', label: 'Month' },
            { value: 'year', label: 'Year' },
            { value: 'all', label: 'All time' },
          ]}
          value={span}
          onChange={setSpan}
        />
        <Chips multiple equal label="Days" options={DAYS} value={days} onChange={setDays} />
        <Chips label="Life area" options={AREA_OPTIONS} value={area} onChange={setArea} />
        <ColourChoice
          value={colour}
          onChange={setColour}
          follows={{
            label: 'Same as its area',
            area: area ?? 'others',
            onChoose: () => setColour(null),
          }}
        />
        <div>
          <Switch label="Remind me" checked={remind} onChange={setRemind} />
          <Switch
            label="Quiet hours"
            help="No reminders from 10:00 pm to 6:00 am."
            checked={quiet}
            onChange={setQuiet}
          />
          <Switch label="Follow-ups" checked={false} onChange={setQuiet} disabled />
        </div>
        <div>
          <Tick
            label="Choose three past papers"
            checked={!!steps[0]}
            onChange={(on) => setSteps([on, !!steps[1]])}
          />
          <Tick
            label="Book the study room"
            area="education"
            checked={!!steps[1]}
            onChange={(on) => setSteps([!!steps[0], on])}
          />
          <Tick label="Pay the fee" checked onChange={() => {}} area="financial" />
          <Tick label="Locked after two days" checked={false} onChange={() => {}} disabled />
        </div>
      </div>
    </Part>
  )
}

function Sheets() {
  const [open, setOpen] = useState<'add' | 'long' | null>(null)
  const [asking, setAsking] = useState(false)
  const name = useRef<HTMLInputElement>(null)
  const close = () => setOpen(null)
  return (
    <Part title="Sheets and toasts">
      <Line>
        <Button variant="quiet" onClick={() => setOpen('add')}>
          Open sheet
        </Button>
        <Button variant="quiet" onClick={() => setOpen('long')}>
          Open long sheet
        </Button>
        <Button variant="quiet" onClick={() => setAsking(true)}>
          Ask first
        </Button>
        <Button variant="quiet" onClick={() => toast('Goal saved')}>
          Show toast
        </Button>
        <Button
          variant="quiet"
          onClick={() => toast('Habit archived', { onUndo: () => toast('Habit restored') })}
        >
          Show toast with undo
        </Button>
      </Line>
      <Sheet
        open={open === 'add'}
        onClose={close}
        title="Add a habit"
        initialFocus={name}
        footer={<Button onClick={close}>Add habit</Button>}
      >
        <TextField ref={name} label="Name" name="name" placeholder="Read 20 minutes" />
      </Sheet>
      <Sheet
        open={open === 'long'}
        onClose={close}
        title="How streaks count when a habit has more than one scheduled time"
        description="Only scheduled days count."
        footer={
          <>
            <Button variant="danger" onClick={() => setAsking(true)}>
              Delete habit
            </Button>
            <Link to="/goals" className={buttonClass('quiet')}>
              See your goals
            </Link>
          </>
        }
      >
        {Array.from({ length: 12 }, (_, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list never changes
          <p key={i} className="pb-4">
            A day off is not a missed day. If Tuesday isn’t on the schedule, Monday and Wednesday
            are next to each other in the streak.
          </p>
        ))}
      </Sheet>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          close()
          toast('Habit deleted', { onUndo: () => toast('Habit restored') })
        }}
        title="Delete this habit?"
        confirmLabel="Delete habit"
        danger
      >
        It stays in the trash for 30 days. Your history is kept.
      </ConfirmSheet>
    </Part>
  )
}

function States() {
  const [retrying, setRetrying] = useState(false)
  return (
    <>
      <Part title="Progress bar">
        <div className="flex max-w-md flex-col gap-3">
          <ProgressBar label="Pass the entrance exam" area="education" value={42} />
          <ProgressBar label="Save for a laptop" area="financial" value={100} />
          <ProgressBar label="Run 10 km" area="health" value={0} />
          <ProgressBar label="Read more" area="personal" value={50} text="12 of 24 books" />
          <ProgressBar label="Start a shop" area="business" value={null} />
          <ProgressBar label="Everything together" value={35} />
        </div>
      </Part>
      <Part title="Empty, error and loading">
        <EmptyState action={<Button>Add a goal</Button>}>
          Goals you’re working towards go here.
        </EmptyState>
        <ErrorState
          title="Your goals couldn’t open"
          retrying={retrying}
          onRetry={() => {
            setRetrying(true)
            setTimeout(() => setRetrying(false), 1500)
          }}
        >
          Nothing is lost. They are still on this device.
        </ErrorState>
        <Loading label="Loading today…">
          <div className="tile-grid">
            <Skeleton shape="tile" />
            <Skeleton shape="tile" />
          </div>
        </Loading>
        <Skeleton shape="title" />
        <Skeleton />
        <Skeleton shape="row" />
      </Part>
    </>
  )
}

/** Every component in every state. Development only. */
export function Gallery() {
  const { theme, setTheme } = useTheme()
  return (
    <Screen title="Components">
      <div className="max-w-md pb-10">
        <SegmentedControl
          label="Theme"
          options={[
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
            { value: 'system', label: 'Same as device' },
          ]}
          value={theme}
          onChange={setTheme}
        />
      </div>
      <Items />
      <Buttons />
      <Fields />
      <Choices />
      <Sheets />
      <States />
    </Screen>
  )
}
