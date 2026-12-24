import { type AnyRoute, createRoute } from '@tanstack/react-router'
import { Gallery } from './gallery'
import { StepsAlone } from './steps'

/** Adds the screens that only exist while developing. */
export function addDevRoutes(root: AnyRoute) {
  const gallery = createRoute({
    getParentRoute: () => root,
    path: '/dev/components',
    component: Gallery,
  })
  const steps = createRoute({
    getParentRoute: () => root,
    path: '/dev/steps/$id',
    component: StepsAlone,
  })
  root.addChildren([...(Object.values(root.children ?? {}) as AnyRoute[]), gallery, steps])
}
