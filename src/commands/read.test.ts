import { rmSync } from "node:fs"
import { join } from "node:path"
import { cli } from "cleye"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createTestProject } from "../lib/test-setup.js"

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

vi.mock("../lib/fs-helpers.js", async () => {
  const actual = (await vi.importActual("../lib/fs-helpers.js")) as Record<
    string,
    unknown
  >
  return {
    ...actual,
    readFileSyncOrThrow: vi.fn(actual.readFileSyncOrThrow as () => unknown),
  }
})

vi.mock("../core/config.js", async () => {
  const actual = (await vi.importActual("../core/config.js")) as Record<
    string,
    unknown
  >
  return { ...actual, loadProjectFrom: vi.fn() }
})

import { loadProjectFrom } from "../core/config.js"
import * as cliMod from "../lib/cli.js"
import { readFileSyncOrThrow } from "../lib/fs-helpers.js"
import { readCommand } from "./read.js"

const testProject = createTestProject("read-cmd")

const PM_JSON = {
  directory: "docs",
  types: {
    feature: { tag: "feat" },
    spec: { tag: "spec" },
    task: { tag: "task" },
  },
}

const BASIC_SETUP = {
  pmJson: PM_JSON,
  files: {
    "docs/001.feat.user-auth.md": {
      title: "User authentication",
      status: "new",
      created_on: "2026-03-20",
    },
    "docs/002.spec.login-flow.md": {
      parent: "1.feat.user-auth",
      title: "Login flow",
      status: "new",
      created_on: "2026-03-20",
    },
    "docs/003.task.jwt-middleware.md": {
      parent: "2.spec.login-flow",
      title: "Add JWT middleware",
      status: "done",
      created_on: "2026-03-21",
    },
    "docs/004.task.session-store.md": {
      parent: "2.spec.login-flow",
      title: "Session store",
      status: "new",
      created_on: "2026-03-21",
    },
  },
} as const

describe("read command", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const { dir, project } = testProject.setup(BASIC_SETUP)
    vi.spyOn(process, "cwd").mockReturnValue(dir)
    vi.mocked(loadProjectFrom).mockReturnValue(project)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("outputs raw file content", () => {
    cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1"])
    expect(cliMod.write).toHaveBeenCalledWith(
      expect.stringContaining("title: User authentication"),
    )
  })

  it("includes frontmatter in output", () => {
    cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1"])
    const content = vi.mocked(cliMod.write).mock.calls[0][0]
    expect(content).toMatch(/^---\n/)
  })

  it("aborts on non-existent document", () => {
    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "999"]),
    ).toThrow("Document 999 not found")
  })

  it("aborts on invalid ID", () => {
    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "xyz"]),
    ).toThrow("Invalid document ID")
  })

  it("does not print a header for a single ID", () => {
    cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1"])
    const headers = vi
      .mocked(cliMod.info)
      .mock.calls.filter(([line]) => String(line).includes("CONTENT OF"))
    expect(headers).toHaveLength(0)
  })

  it("prints a header per document when several IDs are given", () => {
    cli({ name: "pm", commands: [readCommand] }, undefined, [
      "read",
      "1",
      "2",
      "4",
    ])
    const headers = vi
      .mocked(cliMod.info)
      .mock.calls.map(([line]) => String(line))
      .filter((line) => line.includes("CONTENT OF"))
    expect(headers).toHaveLength(3)
    expect(headers[0]).toContain("001.feat.user-auth.md")
    expect(headers[1]).toContain("002.spec.login-flow.md")
    expect(headers[2]).toContain("004.task.session-store.md")
  })

  it("prints each document's content in order", () => {
    cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1", "2"])
    const bodies = vi
      .mocked(cliMod.write)
      .mock.calls.map(([line]) => String(line))
    expect(bodies).toHaveLength(2)
    expect(bodies[0]).toContain("title: User authentication")
    expect(bodies[1]).toContain("title: Login flow")
  })

  it("aborts before any output if one of several IDs is missing", () => {
    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, [
        "read",
        "1",
        "999",
      ]),
    ).toThrow("Document 999 not found")
    expect(cliMod.write).not.toHaveBeenCalled()
  })

  it("rejects a group ID with a dedicated message", () => {
    const { dir, project } = testProject.setup({
      pmJson: PM_JSON,
      dirs: ["docs/010.backlog"],
    })
    vi.spyOn(process, "cwd").mockReturnValue(dir)
    vi.mocked(loadProjectFrom).mockReturnValue(project)

    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "10"]),
    ).toThrow("Node 10 is a group directory, not a document")
    expect(cliMod.write).not.toHaveBeenCalled()
  })

  it("aborts with a readable error when the documents directory is missing", () => {
    const { dir, project } = testProject.setup(BASIC_SETUP)
    vi.spyOn(process, "cwd").mockReturnValue(dir)
    vi.mocked(loadProjectFrom).mockReturnValue(project)
    rmSync(join(dir, "docs"), { recursive: true })
    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1"]),
    ).toThrow("Root directory not found")
    expect(cliMod.abortError).toHaveBeenCalledWith(
      expect.stringContaining("Root directory not found"),
    )
  })

  it("aborts with the read error when a listed document cannot be read", () => {
    vi.mocked(readFileSyncOrThrow).mockImplementationOnce(() => {
      throw new Error("Cannot read file: disk failure")
    })
    expect(() =>
      cli({ name: "pm", commands: [readCommand] }, undefined, ["read", "1"]),
    ).toThrow("Cannot read file: disk failure")
    expect(cliMod.abortError).toHaveBeenCalledWith(
      "Cannot read file: disk failure",
    )
    expect(cliMod.write).not.toHaveBeenCalled()
  })
})
