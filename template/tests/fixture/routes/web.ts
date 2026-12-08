import { json } from 'mimarjs/http'
import type { Router } from 'mimarjs/routing'
// #if http
import { route as link } from 'mimarjs/routing'
import { show } from '../../../src/index.ts'
// #endif

// The fixture application's own routes. Its package's routes are added by the package's provider.
export default (route: Router) => {
    route.get('/', async () => json({ home: true }))
    // #if http
    route.get('/links', async () => json({ page: link(show) }))
    // #endif
}
