import type { Command } from "cleye"
import * as cli from "./cli.js"

/**
 * Makes a command abort on arguments beyond those its parameters declare.
 * cleye only rejects unknown flags, through `strictFlags`.
 */
export function refuseSurplusArguments(command: Command): Command {
  const parameters = command.options.parameters ?? []
  // A spread parameter, `<name...>` or `[name...]`, takes all the arguments.
  const max = parameters.some((p) => p.slice(0, -1).endsWith("..."))
    ? Number.POSITIVE_INFINITY
    : parameters.length

  return {
    ...command,
    callback: (argv) => {
      if (argv._.length > max) {
        cli.abortError(`Unexpected argument: ${argv._[max]}`)
      }
      return command.callback?.(argv)
    },
  }
}
