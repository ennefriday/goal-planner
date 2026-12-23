import { type AnyRoute, createRoute } from '@tanstack/react-router'
import { Gallery } from './gallery'

/** Adds the screens that only exist while developing. */
export function addDevRoutes(root: AnyRoute) {
  const gallery = createRoute({
    getParentRoute: () => root,
    path: '/dev/components',
    component: Gallery,
  })
  root.addChildren([...(Object.values(root.children ?? {}) as AnyRoute[]), gallery])
}
