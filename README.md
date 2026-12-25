![StoryboardAI](assets/banner.svg)

# StoryboardAI

**Free open-source storyboard planner for AI video creators — Hindi + English.**
**AI video creators के लिए मुफ़्त open-source storyboard planner — Hindi + English।**

Plan a whole AI video before you spend a single generation credit: break the story
into scenes, lock each character's look once, and let StoryboardAI inject those
locks into every image and video prompt automatically — so faces and outfits stay
consistent from clip to clip.

एक भी generation credit खर्च करने से पहले पूरी video plan करो: कहानी को scenes में
बाँटो, हर character का look एक बार lock करो, और StoryboardAI उसे हर image/video
prompt में अपने आप जोड़ देगा — ताकि हर clip में चेहरा और कपड़े एक जैसे रहें।

## Features / ख़ासियतें

- **Scenes** — number, title, duration, shot type, camera movement, characters,
  location, Hindi + English dialogue, image prompt, video prompt, negative
  prompt, and status (idea → scripted → image-ready → video-ready → done).
- **Character locks** — name, appearance, outfit and voice notes per character;
  locks auto-inject into final prompts. No more re-typing the same look.
- **Reorder** scenes with ↑ / ↓ buttons; numbering updates itself.
- **Runtime calculator** — total duration of the storyboard at a glance.
- **Export** the production sheet as **Markdown** or **JSON**; **import** JSON back.
- **Autosave** in your browser (localStorage). No server, no account, no tracking.
- **Print-friendly** view for a paper/PDF production sheet.
- **Example project** preloaded (fictional lion/bull/tiger village story,
  6 scenes) and clearly labelled as an example — edit or replace it.

## Run it / चलाओ

No build step, no dependencies. Either open the GitHub Pages site for this repo,
or run locally:

```bash
git clone https://github.com/bhavishyarajputt83-web/storyboardai.git
cd storyboardai
npm run serve   # python3 -m http.server 8000
# open http://localhost:8000
```

> Opening `index.html` directly with `file://` may block ES modules in some
> browsers; the local server above avoids that.

## Library / लाइब्रेरी

The core logic is a dependency-free ES module you can reuse:

```js
import { createProject, buildVideoPrompt, exportMarkdown } from "./src/storyboard.js";
```

Run the tests (Node.js 18+):

```bash
npm test
```

## Project structure

```text
index.html / styles.css / app.js   web app (plain HTML/CSS/JS, no CDN)
src/storyboard.js                  core library (model, prompts, export)
src/example.js                     bundled example project
data/example-project.json          same example as JSON
test/storyboard.test.js            node --test unit tests
docs/ROADMAP.md                    planned work
```

## Honest notes / साफ़ बात

- This is a young v0.1.0 project. It does not generate images or videos itself —
  it prepares consistent prompts you paste into your generator of choice.
- Your storyboard lives only in your browser. Export JSON to back it up or
  move it to another device.
- Feedback and contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © Bhavishya Rajput
