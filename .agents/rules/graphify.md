---
trigger: always_on
description: Consult the graphify knowledge graph at graphify-out/ for codebase and architecture questions.
---

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- For codebase or architecture questions, when `graphify-out/graph.json` exists, use the graph first. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. For a broad question about how a feature spans files, run `graphify query "<question>"` (CLI) or `query_graph` (MCP). Use `graphify path "<A>" "<B>"` / `shortest_path` for relationships and `graphify explain "<concept>"` / `get_node` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` / `get_section` returns that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than `GRAPH_REPORT.md` or raw grep output.
- Do NOT read `.agents/skills/graphify/SKILL.md` or its `references/` for standard codebase lookups (`def`, `callers`, `callees`, `explain`, `path`, `query`, `outline`); only open `SKILL.md` when the user explicitly runs `/graphify`.
- **Classic non-module global JS cross-check:** Because this project loads `www/js/*.js` as classic non-module scripts sharing a single global scope, whenever checking the impact of changing a global function signature across files, ALWAYS cross-check with `node scripts/gen-contracts.js --callers <simbol>`.
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context
- After modifying code files in this session, always run `graphify update .` as part of the mandatory post-edit verification (`node --check www/js/*.js && node scripts/gen-contracts.js && graphify update .`, AST-only, no API cost) so `graphify-out/graph.json` stays immediately in sync even before committing; the configured git hooks also auto-refresh the graph on commit/checkout/merge/rebase.
