# Changelog

All notable changes to this project will be documented in this file.

## [0.16.0] - 2026-12-22

### 🚀 Features

- *(cli)* [**breaking**] Reject unknown options and unexpected arguments, add pm list --all

### 🐛 Bug Fixes

- Report pm status errors without a stack trace
- Keep directories that have an ID in pm tidy

### 💼 Other

- Replace quick-feature skill with idea capture in pm-guide
- Record answered decisions in specs before acting on them

### 🚜 Refactor

- Remove dead code found by coverage excuses
- Share project loading across commands

### 📚 Documentation

- Replace graveyard mitigation with backlog spec
- *(skills)* Reworded skills description
- *(skills)* Trigger pm-guide on pm work, not on pm.json presence

### 🧪 Testing

- Cover command error paths
- Cover untested command output
- Cover interactive prompts of init and tidy
- Cover untested core branches
- Cover untested lib branches
- Cover the argv dispatch of main

### ⚙️ Miscellaneous Tasks

- Set up stir and excuse
- Serialize coverage runs with flock

## [0.15.0] - 2026-12-02

### 🚀 Features

- Skills tweaks to avoid spec loops

## [0.14.0] - 2026-10-08

### 🚀 Features

- Warn empty bodies in pm tidy

### 💼 Other

- Skill changes for better spec iteration

### ⚙️ Miscellaneous Tasks

- Fix stale build files
- Describe project in README.md

## [0.13.1] - 2026-09-03

### 💼 Other

- Add implementation rules section
- Better documentation around reading files and specs writing
- Reshape the spec.md guide

### ⚙️ Miscellaneous Tasks

- *(pm)* Remember skill install tasks for future README.md

## [0.13.0] - 2026-08-27

### 🚀 Features

- Pm tidy will also rewrite IDs in string parent refs
- [**breaking**] New flat model

### 🐛 Bug Fixes

- Use ID formatter with pm tidy

## [0.12.0] - 2026-06-02

### 🚀 Features

- Allow to read multiple documents with pm read

## [0.11.1] - 2026-05-28

### 🐛 Bug Fixes

- Fixed version display on releases

## [0.11.0] - 2026-05-28

### 📚 Documentation

- Prefer pm read over context for parallel calls
- Skill tweaks
- Prevent pm which calls from Claude after pm new
- Prevent useless task creation in pm-guide skill

## [0.10.1] - 2026-04-13

### ⚙️ Miscellaneous Tasks

- Cleanup unused imports

## [0.10.0] - 2026-04-13

### 🚀 Features

- Support renaming file slug when title changes

## [0.9.1] - 2026-04-05

### ⚙️ Miscellaneous Tasks

- Fix tests unused variables

## [0.9.0] - 2026-04-05

### 🚀 Features

- Support 'blocked by' in workflows
- New pm-hello skill workflow
- Simplified 'next' command to display a tree of active documents

### 🚜 Refactor

- Avoid double-file read on pm context

### ⚙️ Miscellaneous Tasks

- Claude rules

## [0.8.0] - 2026-04-01

### 🚀 Features

- Added ability to hide doctype from pm next
- Better error output for reserved properties
- New next verbose output format

### 📚 Documentation

- Tell agents how to read a full context

## [0.7.0] - 2026-03-25

### 🚀 Features

- Allow the which command to print document paths

### 🚜 Refactor

- Normalize data representation of documents
- Deleted greedy array document scanner

### 📚 Documentation

- Use long options in skills

### ⚙️ Miscellaneous Tasks

- Cleanup spec documents

## [0.6.0] - 2026-03-24

### 🚀 Features

- Removed built-in types
- New blocked states
- Better formatting output
- Align status breakdown globally
- Added 'next' command to help agents find more work

### 🧪 Testing

- New declarative fixture system for tests

### ⚙️ Miscellaneous Tasks

- Format codebase using biome
- Fixed biome warnings

## [0.5.0] - 2026-03-24

### 🚀 Features

- Allow setting and filtering by custom properties
- Done status for spec is now 'done'
- Remove support for positional property edits

## [0.4.0] - 2026-03-23

### 🚀 Features

- Added the hello skill and pm info command
- Breakdown of statuses in the status command
- Tidy command will format parent ids as full references
- Added the quick feature skill

### 🐛 Bug Fixes

- The tidy command now handles orphans correctly

### 🧪 Testing

- Added test for the cli space
- Ensure parent refs work well in numeric and full format

## [0.3.0] - 2026-03-23

### ⚙️ Miscellaneous Tasks

- Added npm publication tooling
- Renamed package

## [0.2.1] - 2026-03-23

### ⚙️ Miscellaneous Tasks

- Git cliff configuration

## [0.2.0] - 2026-03-23

### 🚀 Features

- Base standard features
- Rename open/closed to active/done
- Export config schema with jsdelivr
- Change no-current help output
- Added tidy command
- Default status command for raw pm call
- Added example skill for guidelines
- Accept variadic arguments to name a new document

### 🐛 Bug Fixes

- Fixed directory naming in tidy command

### 🧪 Testing

- Initialize test suite

### ⚙️ Miscellaneous Tasks

- Use coverage in check command
- Iterations on file relationships
- Added release script

