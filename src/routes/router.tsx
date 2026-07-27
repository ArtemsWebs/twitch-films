import { createRouter } from '@tanstack/react-router'
import { catalogRoute } from './catalog'
import { filmRoute } from './film'
import { rootRoute } from './root'

const routeTree = rootRoute.addChildren([catalogRoute, filmRoute])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
