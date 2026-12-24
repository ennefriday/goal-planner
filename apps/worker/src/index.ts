import type { Env } from './env'
import { run } from './run'

export default {
  scheduled: (_controller, env) => run(env),
} satisfies ExportedHandler<Env>
