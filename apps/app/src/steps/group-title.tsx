/** Sets a group apart from what stands above it. Its list says the same to a screen reader. */
export const GroupTitle = ({ children }: { children: string }) => (
  <p aria-hidden data-glide={children} className="pt-4 pb-1 font-bold text-label">
    {children}
  </p>
)
