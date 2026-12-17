import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it, vi } from "vitest"

const cliMock = vi.fn(() => ({
  command: "list",
  _: [],
  showHelp: vi.fn(),
}))

vi.mock("cleye", async (importOriginal) => {
  const actual = await importOriginal<typeof import("cleye")>()
  return { ...actual, cli: cliMock }
})

vi.mock("./lib/cli.js", async () => {
  const actual = (await vi.importActual("./lib/cli.js")) as Record<
    string,
    unknown
  >
  return {
    ...actual,
    abortError: vi.fn((msg: string) => {
      throw new Error(msg)
    }),
  }
})

vi.mock("./commands/default.js", () => ({ runDefaultCommand: vi.fn() }))

const packageJsonPath = fileURLToPath(
  new URL("../package.json", import.meta.url),
)
const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8")) as {
  version: string
}

describe("main CLI", () => {
  afterEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
  })

  it("uses the package version for --version", async () => {
    await import("./main.js")

    expect(cliMock).toHaveBeenCalledWith(
      expect.objectContaining({ version: packageJson.version }),
    )
  })

  it("runs neither the default command nor an abort for a known command", async () => {
    await import("./main.js")
    const { runDefaultCommand } = await import("./commands/default.js")
    const { abortError } = await import("./lib/cli.js")

    expect(runDefaultCommand).not.toHaveBeenCalled()
    expect(abortError).not.toHaveBeenCalled()
  })

  it("runs the default command when no command is given", async () => {
    cliMock.mockReturnValueOnce({
      command: undefined as unknown as string,
      _: [],
      showHelp: vi.fn(),
    })

    await import("./main.js")
    const { runDefaultCommand } = await import("./commands/default.js")

    expect(runDefaultCommand).toHaveBeenCalledTimes(1)
  })

  it("shows help and aborts for an unknown command", async () => {
    const showHelp = vi.fn()
    cliMock.mockReturnValueOnce({
      command: undefined as unknown as string,
      _: ["bogus"] as never[],
      showHelp,
    })

    await expect(import("./main.js")).rejects.toThrow("Unknown command bogus")
    const { abortError } = await import("./lib/cli.js")
    const { runDefaultCommand } = await import("./commands/default.js")

    expect(showHelp).toHaveBeenCalledTimes(1)
    expect(abortError).toHaveBeenCalledWith("Unknown command bogus")
    expect(runDefaultCommand).not.toHaveBeenCalled()
  })
})
