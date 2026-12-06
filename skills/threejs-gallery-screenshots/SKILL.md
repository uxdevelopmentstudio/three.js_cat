---
name: threejs-gallery-screenshots
description: Capture and maintain consistent screenshots for the three.js_cat model comparison gallery, including model, reasoning, AI index, cost, and click-through pages.
metadata:
  short-description: Capture Three.js model gallery screenshots
---

# Three.js Gallery Screenshots

Use this skill when generating or refreshing screenshots for the `three.js_cat` repository or its model comparison gallery.

## Workflow

1. **Inspect the repository before changing files.** Check the current branch and working tree. Preserve pre-existing edits, untracked model folders, and user changes. Review `models.md`, the root gallery `index.html`, `previews/`, and the contents of `katze/`.
2. **Build the capture list from the pages.** Include each immediate child directory of `katze/` that contains an `index.html`. Do not infer inclusion from folder names alone. Respect explicit user instructions to include, exclude, rename, or delete entries.
3. **Read metadata from the repository.** Use folder names and `models.md` to identify model and reasoning effort. Preserve Artificial Analysis index and cost values, including values encoded in names such as `AI37_0.41`. Do not recalculate or replace these values. If a value is missing or ambiguous, show `—` in the gallery and report the gap instead of guessing.
4. **Serve pages over local HTTP.** Use the repository's existing browser and dependencies where possible. Navigate to each `katze/<folder>/index.html` in Chromium with Playwright or an equivalent browser automation tool. A local server avoids `file://` module and CORS issues.
5. **Wait for a real render.** Use a consistent desktop viewport of 1280 × 800 to match the existing previews. Wait for the Three.js canvas to be attached, visible, and non-zero in size; allow the scene a short settling interval before capture. Record browser page errors and failed script/module requests. Do not save an empty or failed render as a valid preview.
6. **Handle unavailable external modules carefully.** First inspect the page's actual imports and versions. If a CDN is unreachable in the capture environment, use a temporary local equivalent only when its version is compatible with the page. Keep such routing or package installs in temporary tooling; do not rewrite the page's imports or add capture-only dependencies to the project without a user request. If a compatible dependency cannot be established, report the affected page rather than capturing a misleading substitute.
7. **Save a stable preview per page.** Store JPEGs in `previews/`, using a stable filename derived from the directory name (for example, `previews/<folder-name>.jpg`). Keep the capture dimensions consistent with the viewport. Do not overwrite unrelated preview assets.
8. **Update the gallery only as needed.** Keep one card per included page and display model, reasoning effort, AI index, and cost from repository metadata. Link the screenshot itself to `katze/<folder>/index.html` so clicking it opens that page in the browser. Preserve other existing root content, such as `Katze.html`.
9. **Review the result.** Confirm every included page has a corresponding non-empty image, the image and card counts agree, each capture shows a rendered canvas, and links resolve to the matching `index.html`. Check for new page errors. Leave unrelated user changes untouched.
10. **Summarize clearly.** Report the number of captured pages, output location, any missing metadata or rendering issues, and whether gallery links were updated. Commit, push, or publish only when the user requests that action.

## Repository conventions

- Page source: `katze/<folder>/index.html`
- Model and comparison metadata: `models.md` and the existing folder names
- Screenshot output: `previews/`
- Gallery entry point: root `index.html`
- Standard capture viewport: 1280 × 800

When a repository already has a capture script, browser setup, or naming convention, inspect and follow it if it is compatible with these conventions. Prefer adapting the existing tooling over creating a second capture pipeline.
