import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { stripVTControlCharacters } from "node:util"
import { afterEach, describe, expect, it, vi } from "vitest"
import { parseFrontmatter } from "./lib/frontmatter.js"
import { createTestProject } from "./lib/test-setup.js"

const testProject = createTestProject("command-line")

const PM_JSON = {
  directory: "docs",
  types: {
    feature: { tag: "feat" },
    task: { tag: "task" },
  },
}

function setupProject(): string {
  return testProject.setup({
    pmJson: PM_JSON,
    files: {
      "docs/001.feat.auth.md": { title: "Auth", status: "new" },
      "docs/002.task.login.md": { title: "Login", status: "new" },
      "docs/003.task.jwt.md": { title: "JWT", status: "done" },
      "docs/004.task.stuck.md": { title: "Stuck", status: "blocked" },
      "docs/005.feat.legacy.md": { title: "Legacy", status: "done" },
    },
  }).dir
}

function setupUntidyProject(): string {
  return testProject.setup({
    pmJson: PM_JSON,
    dirs: ["docs/010.icebox"],
    files: {
      "docs/011.task.later.md": {
        parent: "10.icebox",
        title: "Later",
        status: "new",
      },
    },
  }).dir
}

class ExitSignal extends Error {}

type Run = { status: number; output: string }

/**
 * Runs the real `main.ts` in this process, as `pm ...args` from `dir`.
 * `process.exit` throws to stop the code that calls it. What happens after the
 * first exit is discarded, as the real process would be gone.
 */
async function pm(dir: string, ...args: string[]): Promise<Run> {
  let exitStatus: number | undefined
  let output = ""
  const unexpectedRejections: unknown[] = []

  const print = (text: unknown) => {
    if (exitStatus === undefined) output += String(text)
    return true
  }
  const printLine = (text: unknown = "") => {
    print(`${text}\n`)
  }

  vi.spyOn(process, "cwd").mockReturnValue(dir)
  vi.spyOn(process.stdout, "write").mockImplementation(print)
  vi.spyOn(process.stderr, "write").mockImplementation(print)
  vi.spyOn(console, "log").mockImplementation(printLine)
  vi.spyOn(console, "error").mockImplementation(printLine)
  vi.spyOn(process, "exit").mockImplementation((code) => {
    exitStatus ??= Number(code ?? 0)
    throw new ExitSignal()
  })

  // An exit from an async command rejects a promise that main.ts does not hold.
  const rejectionListeners = process.listeners("unhandledRejection")
  process.removeAllListeners("unhandledRejection")
  process.on("unhandledRejection", (reason) => {
    if (!(reason instanceof ExitSignal)) unexpectedRejections.push(reason)
  })

  const originalArgv = process.argv
  process.argv = ["node", "pm", ...args]
  vi.resetModules()
  try {
    await import("./main.js")
  } catch (err) {
    if (!(err instanceof ExitSignal)) throw err
  } finally {
    // Async commands only chain promises over synchronous file operations: they
    // are over, and their rejections reported, before the next macrotask.
    await new Promise((resolve) => setImmediate(resolve))
    process.argv = originalArgv
    process.removeAllListeners("unhandledRejection")
    for (const listener of rejectionListeners) {
      process.on("unhandledRejection", listener)
    }
  }
  if (unexpectedRejections.length > 0) throw unexpectedRejections[0]

  return {
    status: exitStatus ?? 0,
    output: stripVTControlCharacters(output),
  }
}

function snapshot(dir: string): Record<string, string> {
  const paths = readdirSync(dir, { recursive: true, encoding: "utf-8" })
  return Object.fromEntries(
    paths.sort().map((path) => {
      const absPath = join(dir, path)
      return statSync(absPath).isDirectory()
        ? [path, "(directory)"]
        : [path, readFileSync(absPath, "utf-8")]
    }),
  )
}

function lines(output: string): string[] {
  return output.trimEnd().split("\n")
}

/** Runs `pm ...args` and expects a single error line naming `offender`, exit
 * status 1, and an unchanged project directory. */
async function expectRefused(
  dir: string,
  args: string[],
  offender: string,
): Promise<void> {
  const before = snapshot(dir)
  const { status, output } = await pm(dir, ...args)

  expect({ status, lines: lines(output) }).toEqual({
    status: 1,
    lines: [expect.stringContaining(offender)],
  })
  expect(snapshot(dir)).toEqual(before)
}

describe("command line", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe("pm without a command", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["--bogus"], "--bogus")
    })
  })

  describe("pm new <type> <title...>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        setupProject(),
        ["new", "task", "Logout", "--bogus"],
        "--bogus",
      )
    })

    it("creates the document with the whole title when it has several words", async () => {
      const dir = setupProject()
      const before = snapshot(dir)

      const { status } = await pm(dir, "new", "task", "Fix", "the", "logout")

      expect(status).toBe(0)
      const created = join("docs", "006.task.fix-the-logout.md")
      const after = snapshot(dir)
      expect(after).toEqual({ ...before, [created]: expect.any(String) })
      expect(parseFrontmatter(after[created]).data.title).toBe("Fix the logout")
    })
  })

  describe("pm list", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["list", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["list", "kumquat"], "kumquat")
    })

    it("refuses an unexpected argument after --", async () => {
      await expectRefused(setupProject(), ["list", "--", "kumquat"], "kumquat")
    })

    it("prints every document with --all: active, blocked and done", async () => {
      const { status, output } = await pm(setupProject(), "list", "--all")

      expect(status).toBe(0)
      expect(lines(output)).toEqual([
        "feat 001 Auth (new)",
        "task 002 Login (new)",
        "task 003 JWT (done)",
        "task 004 Stuck (blocked)",
        "feat 005 Legacy (done)",
      ])
    })

    it("prints every document with -a: active, blocked and done", async () => {
      const { status, output } = await pm(setupProject(), "list", "-a")

      expect(status).toBe(0)
      expect(lines(output)).toEqual([
        "feat 001 Auth (new)",
        "task 002 Login (new)",
        "task 003 JWT (done)",
        "task 004 Stuck (blocked)",
        "feat 005 Legacy (done)",
      ])
    })

    it("prints all the tasks, whatever their status, and no other document with --all --type task", async () => {
      const { status, output } = await pm(
        setupProject(),
        "list",
        "--all",
        "--type",
        "task",
      )

      expect(status).toBe(0)
      expect(lines(output)).toEqual([
        "task 002 Login (new)",
        "task 003 JWT (done)",
        "task 004 Stuck (blocked)",
      ])
    })

    it("refuses --all-statuses as an unknown option", async () => {
      await expectRefused(
        setupProject(),
        ["list", "--all-statuses"],
        "--all-statuses",
      )
    })

    it("refuses -S as an unknown option", async () => {
      await expectRefused(setupProject(), ["list", "-S"], "-S")
    })

    it("describes --all in --help as showing everything, without mentioning statuses", async () => {
      const { output } = await pm(setupProject(), "list", "--help")

      const description = output.match(/--all[ \t]+(\S.*)/)?.[1] ?? ""
      expect(description).toMatch(/\b(everything|every|all)\b/i)
      expect(description).not.toMatch(/status/i)
    })
  })

  describe("pm read <id...>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["read", "1", "--bogus"], "--bogus")
    })

    it("prints each document when given several IDs", async () => {
      const dir = setupProject()

      const { status, output } = await pm(dir, "read", "1", "2")

      const files = snapshot(dir)
      expect(status).toBe(0)
      expect(output).toContain(files[join("docs", "001.feat.auth.md")])
      expect(output).toContain(files[join("docs", "002.task.login.md")])
    })
  })

  describe("pm edit <id>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        setupProject(),
        ["edit", "1", "--set", "status:done", "--bogus"],
        "--bogus",
      )
    })

    it("refuses one argument too many", async () => {
      await expectRefused(
        setupProject(),
        ["edit", "1", "002", "--set", "status:done"],
        "002",
      )
    })
  })

  describe("pm done <id>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["done", "1", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["done", "1", "002"], "002")
    })
  })

  describe("pm blocked <id>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        setupProject(),
        ["blocked", "1", "--bogus"],
        "--bogus",
      )
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["blocked", "1", "002"], "002")
    })
  })

  describe("pm ready", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["ready", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["ready", "kumquat"], "kumquat")
    })
  })

  describe("pm next", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["next", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["next", "kumquat"], "kumquat")
    })
  })

  describe("pm show <id>", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["show", "1", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["show", "1", "002"], "002")
    })
  })

  describe("pm current [id]", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        setupProject(),
        ["current", "1", "--bogus"],
        "--bogus",
      )
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["current", "1", "002"], "002")
    })
  })

  describe("pm status", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["status", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["status", "kumquat"], "kumquat")
    })
  })

  describe("pm tidy", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        setupUntidyProject(),
        ["tidy", "--force", "--bogus"],
        "--bogus",
      )
    })

    it("refuses one argument too many", async () => {
      await expectRefused(
        setupUntidyProject(),
        ["tidy", "--force", "kumquat"],
        "kumquat",
      )
    })
  })

  describe("pm init", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(
        testProject.dir(),
        ["init", "--directory", "docs", "--bogus"],
        "--bogus",
      )
    })

    it("refuses one argument too many", async () => {
      await expectRefused(
        testProject.dir(),
        ["init", "--directory", "docs", "kumquat"],
        "kumquat",
      )
    })
  })

  describe("pm which [id...]", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["which", "1", "--bogus"], "--bogus")
    })

    it("prints each path when given several IDs", async () => {
      const { status, output } = await pm(setupProject(), "which", "1", "2")

      expect(status).toBe(0)
      expect(lines(output)).toEqual([
        join("docs", "001.feat.auth.md"),
        join("docs", "002.task.login.md"),
      ])
    })
  })

  describe("pm info", () => {
    it("refuses an unknown option", async () => {
      await expectRefused(setupProject(), ["info", "--bogus"], "--bogus")
    })

    it("refuses one argument too many", async () => {
      await expectRefused(setupProject(), ["info", "kumquat"], "kumquat")
    })
  })
})
