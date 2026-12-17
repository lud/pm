import { loadProjectFrom, type ResolvedProject } from "../core/config.js"
import * as cli from "../lib/cli.js"

export function loadProjectOrAbort(cwd: string): ResolvedProject {
  try {
    return loadProjectFrom(cwd)
  } catch (err) {
    return cli.abortError((err as Error).message)
  }
}
