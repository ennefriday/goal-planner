/** One key, drawn as a small key. */
export const Key = ({ children }: { children: string }) => (
  <kbd className="inline-grid h-7 min-w-7 place-items-center rounded-sm border border-line border-b-3 bg-bg px-2 font-sans font-bold text-ink text-label leading-none">
    {children}
  </kbd>
)
