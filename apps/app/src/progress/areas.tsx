import type { AreaShare } from '@goalwren/data'
import { numberWords, type WallTile, wallOf } from '@goalwren/domain'
import { AreaIcon, cx, Roll, Sheet } from '@goalwren/ui/components'
import { ChevronRight } from 'lucide-react'
import { memo, type ReactNode, useState } from 'react'
import { areaOf } from '../habits/area'
import { LiveBlock } from './block'
import { type BlockProps, nothingIn } from './blocks'
import { PROBE, textSizeOf, tileLayout } from './tile-layout'
import { useWidth } from './use-width'

const GAP = 4

/** A wall of tiles, each area as large as its share of what was done. */
export function AreasBlock({ span, today }: BlockProps) {
  return (
    <LiveBlock
      title="Life areas"
      counted="The same things as in Done, by the area of each one or of its goal."
      read={(data) => data.progress.areas(span)}
      deps={[span.start, span.unit, today]}
      height={20}
      empty={(value) =>
        value.areas.length === 0 && nothingIn(value, 'What you do colours this wall.')
      }
    >
      {({ areas }) => <Wall areas={areas} />}
    </LiveBlock>
  )
}

const nameOf = ({ area }: AreaShare) => (area ? areaOf(area).areaName : 'No area')

const wordsOn = ({ items }: { items: AreaShare[] }) =>
  items.length > 1 ? `${items.length} more` : items.map(nameOf).join()

/** In rem, so that the wall grows with the text. */
const HEIGHTS = [20, 24, 28, 32]

/**
 * The lowest wall on which what shares a tile is no more than the largest area. On a narrow screen many areas need more
 * height for that.
 */
function roomyWall(
  areas: AreaShare[],
  width: number,
  rem: number,
  isReadable: (tile: WallTile<AreaShare>) => boolean,
) {
  const largest = Math.max(...areas.map(({ value }) => value))
  let best: { wall: WallTile<AreaShare>[]; height: number; shared: number } | undefined
  for (const high of HEIGHTS) {
    const height = high * rem
    // The gap lies outside of the box on every side, so that the outer tiles reach its edge.
    const wall = wallOf(areas, { width: width + GAP, height: height + GAP }, isReadable)
    const shared = wall.find(({ items }) => items.length > 1)?.value ?? 0
    if (!best || shared < best.shared) best = { wall, height, shared }
    if (shared <= largest) break
  }
  return best
}

const Wall = memo(function Wall({ areas }: { areas: AreaShare[] }) {
  const [measure, width] = useWidth()
  const [listed, setListed] = useState(false)
  const [probe, wide] = useWidth()
  const rem = textSizeOf(wide)
  const layoutOf = (tile: WallTile<AreaShare>) =>
    tileLayout(tile.width - GAP, tile.height - GAP, wordsOn(tile), numberWords(tile.value), rem)
  const isReadable = (tile: WallTile<AreaShare>) => layoutOf(tile) !== null
  const roomy = width > 0 && rem > 0 ? roomyWall(areas, width, rem, isReadable) : undefined
  const wall = roomy?.wall ?? []
  const small = wall.find((tile) => !layoutOf(tile))
  const shared = wall.find(({ items }) => items.length > 1)
  return (
    <div className="relative flex min-w-0 flex-col gap-3">
      <span
        ref={probe}
        aria-hidden
        className="invisible absolute whitespace-nowrap font-semibold text-body"
      >
        {PROBE}
      </span>
      <ul
        ref={measure}
        aria-label="Life areas"
        className="relative"
        style={{ height: roomy?.height ?? `${HEIGHTS[0]}rem` }}
      >
        {wall.map((tile, index) => (
          <li
            key={tile.items.length > 1 ? 'shared' : (tile.items[0]?.area?.id ?? 'none')}
            className="absolute animate-reward-tick"
            style={{
              left: tile.x,
              top: tile.y,
              width: tile.width - GAP,
              height: tile.height - GAP,
              animationDelay: `${index * 40}ms`,
            }}
          >
            <AreaTile tile={tile} layout={layoutOf(tile)} onList={() => setListed(true)} />
          </li>
        ))}
      </ul>
      {small && (
        <p aria-hidden className="text-label text-muted">
          {small.items.map((item) => `${nameOf(item)} ${numberWords(item.value)}`).join(', ')}
        </p>
      )}
      {shared && (
        <Sheet
          open={listed}
          onClose={() => setListed(false)}
          title={`${shared.items.length} more areas`}
        >
          <ul className="pb-4">
            {shared.items.map((item) => {
              const { area, areaIcon } = areaOf(item.area)
              return (
                <li
                  key={item.area?.id ?? 'none'}
                  data-area={area}
                  className="flex min-h-14 items-center gap-3 border-line py-2 not-first:border-t"
                >
                  <span
                    className={cx(
                      'grid size-10 shrink-0 place-items-center rounded-sm',
                      item.area ? 'bg-area text-on-area' : 'bg-area-tint',
                    )}
                  >
                    <AreaIcon area={area} icon={areaIcon} />
                  </span>
                  <span className="min-w-0 flex-1 break-words font-semibold">{nameOf(item)}</span>
                  <span className="font-bold">{numberWords(item.value)}</span>
                </li>
              )
            })}
          </ul>
        </Sheet>
      )}
    </div>
  )
})

type AreaTileProps = {
  tile: WallTile<AreaShare>
  layout: ReturnType<typeof tileLayout>
  onList: () => void
}

function AreaTile({ tile, layout, onList }: AreaTileProps) {
  const { items, width, height } = tile
  const value = numberWords(tile.value)
  const round = { borderRadius: Math.min(22, Math.min(width, height) / 4) }
  if (items.length > 1 && layout) {
    return (
      <button
        type="button"
        onClick={onList}
        style={round}
        className="pressable size-full bg-surface text-left text-ink"
      >
        <Inside
          layout={layout}
          icon={<ChevronRight aria-hidden className="size-5" strokeWidth={2.4} />}
          value={value}
        >
          {wordsOn(tile)}
        </Inside>
      </button>
    )
  }
  const category = items[0]?.area ?? null
  const { area, areaIcon } = areaOf(category)
  return (
    <div
      data-area={area}
      style={round}
      className={cx(
        'fill size-full',
        category && items.length === 1 ? 'bg-area text-on-area' : 'bg-area-tint text-ink',
      )}
    >
      {layout ? (
        <Inside
          layout={layout}
          icon={<AreaIcon area={area} icon={areaIcon} size="sm" />}
          value={value}
        >
          {wordsOn(tile)}
        </Inside>
      ) : (
        <span className="sr-only">
          {items.map((item) => `${nameOf(item)}, ${numberWords(item.value)}`).join('. ')}
        </span>
      )}
    </div>
  )
}

type InsideProps = {
  layout: 'stacked' | 'line'
  icon: ReactNode
  value: string
  children: string
}

/** The name comes first for a screen reader, and last on the tile. */
const Inside = ({ layout, icon, value, children }: InsideProps) => (
  <span
    className={cx(
      'flex size-full gap-x-2 overflow-hidden p-2.5',
      layout === 'line' ? 'items-center' : 'flex-col justify-between',
    )}
  >
    <span className="order-last line-clamp-2 font-semibold text-label leading-tight">
      {children}
    </span>
    <span className="flex items-center justify-between gap-2">
      <span className="font-extrabold text-title">
        <Roll>{value}</Roll>
      </span>
      {layout === 'stacked' && icon}
    </span>
  </span>
)
