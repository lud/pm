import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { cli } from "cleye"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createTestProject } from "../lib/test-setup.js"

vi.mock("@inquirer/prompts", () => ({ search: vi.fn() }))

vi.mock("../lib/cli.js", async () => {
  const actual = (await vi.importActual("../lib/cli.js")) as Record<
    string,
    unknown
  >
  return {
    ...actual,
    write: vi.fn(),
    writeln: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
    debug: vi.fn(),
    abortError: vi.fn((msg: string) => {
      throw new Error(msg)
    }),
  }
})

vi.mock("../core/tidy.js", async () => {
  const actual = (await vi.importActual("../core/tidy.js")) as Record<
    string,
    unknown
  >
  return {
    ...actual,
    applyTidyPlan: vi.fn(actual.applyTidyPlan as () => unknown),
  }
})

vi.mock("../core/config.js", async () => {
  const actual = (await vi.importActual("../core/config.js")) as Record<
    string,
    unknown
  >
  return { ...actual, loadProjectFrom: vi.fn() }
})

import { search } from "@inquirer/prompts"
import { loadProjectFrom } from "../core/config.js"
import { applyTidyPlan } from "../core/tidy.js"
import * as cliMod from "../lib/cli.js"
import { tidyCommand } from "./tidy.js"

const testProject = createTestProject("tidy-cmd")

const PM_JSON = {
  directory: "docs",
  types: { feature: { tag: "feat" }, task: { tag: "task" } },
}

let dir: string

function setup(config: Parameters<typeof testProject.setup>[0]) {
  const result = testProject.setup(config)
  dir = result.dir
  vi.spyOn(process, "cwd").mockReturnValue(dir)
  vi.mocked(loadProjectFrom).mockReturnValue(result.project)
  return result
}

async function run(...args: string[]) {
  await cli({ name: "pm", commands: [tidyCommand] }, undefined, [
    "tidy",
    ...args,
  ])
  // cleye runs async handlers without awaiting; give the handler a tick
  await new Promise((resolve) => setTimeout(resolve, 50))
}

function allInfoOutput(): string {
  return vi
    .mocked(cliMod.info)
    .mock.calls.map((c) => c[0])
    .join("\n")
}

describe("tidy command", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("reports a clean project", async () => {
    setup({
      pmJson: PM_JSON,
      files: { "docs/001.task.a.md": { title: "A", status: "new" } },
    })
    await run()
    expect(cliMod.success).toHaveBeenCalledWith("Everything is tidy.")
  })

  it("dry-run displays the plan without touching disk", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.feat.core/001.feat.core.md": { title: "Core", status: "new" },
      },
    })
    await run()
    const output = allInfoOutput()
    expect(output).toMatch(/ID changes:/)
    expect(output).toMatch(/1 → 2 \(group core\)/)
    expect(output).toMatch(/Directory renames:/)
    expect(output).toMatch(/001\.feat\.core → .*002\.core/)
    expect(output).toMatch(/Frontmatter updates:/)
    expect(output).toMatch(/→ parent: 002\.core/)
    expect(output).toMatch(/Dry run\. Use -f to apply changes\./)
    // nothing applied
    expect(existsSync(join(dir, "docs/001.feat.core/001.feat.core.md"))).toBe(
      true,
    )
  })

  it("dry-run prints a rewritten depends list as an array", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.task.a.md": { title: "A", status: "new", depends: [2, 3] },
        "docs/002.task.b.md": { title: "B", status: "new" },
        "docs/003.task.c.md": { title: "C", status: "new" },
      },
    })
    await run()
    expect(allInfoOutput()).toMatch(/→ depends: \[002\.task\.b, 003\.task\.c\]/)
  })

  it("applies the plan with --force", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.feat.core/001.feat.core.md": { title: "Core", status: "new" },
        "docs/002.task.stray.md": {
          parent: "1.feat.core",
          title: "Stray",
          status: "new",
        },
      },
    })
    await run("--force")
    expect(cliMod.success).toHaveBeenCalledWith("Tidy complete.")
    expect(existsSync(join(dir, "docs/003.core/001.feat.core.md"))).toBe(true)
    expect(existsSync(join(dir, "docs/003.core/002.task.stray.md"))).toBe(true)
    expect(existsSync(join(dir, "docs/001.feat.core"))).toBe(false)
  })

  it("--force --no-interactive applies without prompting, warning on ambiguities", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.feat.alpha.md": { title: "Alpha", status: "new" },
        "docs/001.feat.beta.md": { title: "Beta", status: "new" },
        "docs/002.feat.child.md": { parent: 1, title: "C", status: "new" },
      },
    })
    await run("--force", "--no-interactive")
    expect(search).not.toHaveBeenCalled()
    expect(cliMod.success).toHaveBeenCalledWith("Tidy complete.")
    const warnings = vi
      .mocked(cliMod.warning)
      .mock.calls.map((c) => c[0])
      .join("\n")
    expect(warnings).toMatch(/ambiguous parent ref/)
    // the duplicate was still renumbered; only the ambiguous ref was left
    expect(existsSync(join(dir, "docs/003.feat.beta.md"))).toBe(true)
  })

  describe("parent prompt", () => {
    function setupAmbiguous() {
      return setup({
        pmJson: PM_JSON,
        files: {
          "docs/001.feat.alpha.md": { title: "Alpha", status: "new" },
          "docs/001.task.beta.md": { title: "Beta", status: "new" },
          "docs/002.task.child.md": {
            parent: 1,
            title: "Child",
            status: "new",
          },
        },
        dirs: ["docs/001.grp"],
      })
    }

    function readChild(): string {
      const file = readdirSync(join(dir, "docs"), {
        recursive: true,
        encoding: "utf-8",
      }).find((f) => f.endsWith(".task.child.md"))
      return readFileSync(join(dir, "docs", file as string), "utf-8")
    }

    function warningsOutput(): string {
      return vi
        .mocked(cliMod.warning)
        .mock.calls.map((c) => c[0])
        .join("\n")
    }

    it("rewrites the parent to the selected candidate", async () => {
      setupAmbiguous()
      vi.mocked(search).mockImplementationOnce(async (opts) => {
        const choices = (await opts.source(undefined, {
          signal: new AbortController().signal,
        })) as { name: string; value: string }[]
        return choices.find((c) => c.name.startsWith("feat"))?.value as string
      })
      await run("--force")

      expect(warningsOutput()).toMatch(/has an ambiguous parent\./)
      expect(cliMod.success).toHaveBeenCalledWith("Tidy complete.")
      expect(readChild()).toMatch(/parent: \d+\.feat\.alpha/)
    })

    it("leaves the parent untouched when the prompt is cancelled", async () => {
      setupAmbiguous()
      vi.mocked(search).mockRejectedValueOnce(new Error("cancelled"))
      await run("--force")

      expect(warningsOutput()).toMatch(/ambiguous parent ref/)
      expect(readChild()).toMatch(/parent: 1\n/)
    })

    it("offers named choices that can be filtered case-insensitively", async () => {
      setupAmbiguous()
      vi.mocked(search).mockRejectedValueOnce(new Error("cancelled"))
      await run("--force")

      const { source } = vi.mocked(search).mock.calls[0][0] as unknown as {
        source: (input?: string) => { name: string; value: string }[]
      }
      expect(source().map((c) => c.name)).toEqual([
        "feat 1 Alpha",
        "task 1 Beta",
        "group 1 grp",
      ])
      expect(source("ALPHA").map((c) => c.name)).toEqual(["feat 1 Alpha"])
      expect(source("GRP").map((c) => c.name)).toEqual(["group 1 grp"])
      expect(source("nothing")).toEqual([])
    })
  })

  it("aborts before planning when a document's frontmatter cannot be parsed", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.feat.core/001.feat.core.md": { title: "Core", status: "new" },
      },
    })
    writeFileSync(join(dir, "docs/002.task.broken.md"), "---\ntitle: [x\n---\n")

    await expect(run("--force")).rejects.toThrow(/002\.task\.broken\.md/)
    expect(cliMod.success).not.toHaveBeenCalled()
    expect(existsSync(join(dir, "docs/001.feat.core/001.feat.core.md"))).toBe(
      true,
    )
  })

  it("prints config and plan warnings on a dry run instead of prompting", async () => {
    setup({
      pmJson: {
        directory: "docs",
        doctypes: { feature: { tag: "feat", dir: "." } },
      },
      files: {
        "docs/001.feat.alpha.md": { title: "Alpha", status: "new" },
        "docs/001.feat.beta.md": { title: "Beta", status: "new" },
        "docs/002.feat.child.md": { parent: 1, title: "C", status: "new" },
      },
    })
    await run()
    const warnings = vi
      .mocked(cliMod.warning)
      .mock.calls.map((c) => c[0])
      .join("\n")
    expect(warnings).toMatch(/Legacy "doctypes"/)
    expect(warnings).toMatch(/ambiguous parent ref/)
  })

  it("aborts with the error when applying the plan fails", async () => {
    setup({
      pmJson: PM_JSON,
      files: {
        "docs/001.feat.core/001.feat.core.md": { title: "Core", status: "new" },
      },
    })
    vi.mocked(applyTidyPlan).mockImplementationOnce(() => {
      throw new Error("Cannot rename: permission denied")
    })
    await expect(run("--force")).rejects.toThrow(
      "Cannot rename: permission denied",
    )
    expect(cliMod.abortError).toHaveBeenCalledWith(
      "Cannot rename: permission denied",
    )
    expect(cliMod.success).not.toHaveBeenCalledWith("Tidy complete.")
  })
})
