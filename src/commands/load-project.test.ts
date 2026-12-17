import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createTestProject } from "../lib/test-setup.js"
import { createTestWorkspace } from "../lib/test-workspace.js"

vi.mock("../lib/cli.js", async () => {
  const actual = (await vi.importActual("../lib/cli.js")) as Record<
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

import * as cli from "../lib/cli.js"
import { loadProjectOrAbort } from "./load-project.js"

const testProject = createTestProject("load-project")
const workspace = createTestWorkspace("load-project-empty")

describe("loadProjectOrAbort", () => {
  beforeEach(() => {
    vi.stubEnv("PMFILE", "")
    vi.mocked(cli.abortError).mockClear()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("returns the loaded project", () => {
    const { dir } = testProject.setup({
      pmJson: { directory: "docs" },
      files: {},
    })
    const project = loadProjectOrAbort(dir)
    expect(project.projectDir).toBe(dir)
  })

  it("aborts with the loader message when no project is found", () => {
    const dir = workspace.dir("none")
    expect(() => loadProjectOrAbort(dir)).toThrow()
    expect(cli.abortError).toHaveBeenCalledTimes(1)
    expect(vi.mocked(cli.abortError).mock.calls[0]?.[0]).toMatch(/pm\.json/)
  })
})
