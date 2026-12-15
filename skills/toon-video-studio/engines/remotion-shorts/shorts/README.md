# Shorts (`kit/` + `checkers/` Workflow)

Copy `../examples/pirate_ship/` to `<name>/` inside this `shorts/` folder so all `../../kit/` and `../../checkers/` relative imports resolve identically.

- Pre-render check:
  `npx.cmd esbuild shorts/<name>/checks.ts --bundle --platform=node --outfile=out/<name>_checks.cjs --log-level=error; node out/<name>_checks.cjs`
- Preview in Studio:
  `npx.cmd remotion studio shorts/<name>/index.ts`
- Test still (`540x960`):
  `npx.cmd remotion still shorts/<name>/index.ts <CompName> out/<name>/test.png --frame=120 --scale=0.5 --gl=angle --timeout=120000`
