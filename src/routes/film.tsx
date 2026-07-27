import { createRoute } from '@tanstack/react-router'
import { FilmPage } from '@/ui/features/film-page/FilmPage'
import { rootRoute } from './root'

export const filmRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/film/$filmId',
  component: function FilmRouteComponent() {
    const { filmId } = filmRoute.useParams()
    return <FilmPage filmId={filmId} />
  },
})
