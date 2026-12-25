import {
  STATUSES, SHOT_TYPES, CAMERA_MOVEMENTS,
  createProject, createScene, createCharacter, moveScene, renumberScenes,
  totalRuntimeSec, formatRuntime,
  buildImagePrompt, buildVideoPrompt, buildNegativePrompt,
  exportMarkdown, exportJSON, importJSON,
} from "./src/storyboard.js";
import { EXAMPLE_PROJECT } from "./src/example.js";

const STORAGE_KEY = "storyboardai.project.v1";
const $ = (sel) => document.querySelector(sel);

let project = load() || createProject(structuredClone(EXAMPLE_PROJECT));

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? createProject(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, exportJSON(project));
  } catch {
    /* storage full/blocked — export JSON manually */
  }
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slug(name) {
  return (name || "storyboard").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "storyboard";
}

function fillSelect(select, options, value) {
  select.innerHTML = "";
  for (const opt of options) {
    const el = document.createElement("option");
    el.value = opt;
    el.textContent = opt;
    select.appendChild(el);
  }
  select.value = value;
}

function renderStats() {
  const total = totalRuntimeSec(project.scenes);
  const done = project.scenes.filter((s) => s.status === "done").length;
  $("#stats").textContent =
    `${project.scenes.length} scenes · Total runtime: ${formatRuntime(total)} (${total}s) · ` +
    `${project.characters.length} characters · ${done} scenes done`;
}

function renderCharacters() {
  const wrap = $("#characters");
  wrap.innerHTML = "";
  const tpl = $("#char-template");
  project.characters.forEach((char, i) => {
    const node = tpl.content.cloneNode(true);
    node.querySelectorAll("[data-field]").forEach((input) => {
      input.value = char[input.dataset.field] || "";
      input.addEventListener("input", () => {
        char[input.dataset.field] = input.value;
        save();
        renderScenes(); // character names/locks appear inside scenes
      });
    });
    node.querySelector('[data-action="delete-char"]').addEventListener("click", () => {
      project.characters.splice(i, 1);
      project.scenes.forEach((s) => {
        s.characterIds = s.characterIds.filter((id) => id !== char.id);
      });
      save();
      renderAll();
    });
    wrap.appendChild(node);
  });
  if (!project.characters.length) {
    wrap.innerHTML = '<p class="hint">Abhi koi character nahi hai. "+ Character jodo" dabao.</p>';
  }
}

function renderScenes() {
  const wrap = $("#scenes");
  wrap.innerHTML = "";
  const tpl = $("#scene-template");
  project.scenes = renumberScenes(project.scenes);
  project.scenes.forEach((scene, i) => {
    const node = tpl.content.cloneNode(true);
    const card = node.querySelector(".scene-card");
    card.querySelector(".scene-title").textContent =
      `Scene ${scene.number}${scene.title ? ` — ${scene.title}` : ""} (${scene.durationSec}s)`;

    const updatePreview = () => {
      card.querySelector(".preview-image").textContent = buildImagePrompt(scene, project.characters);
      card.querySelector(".preview-video").textContent = buildVideoPrompt(scene, project.characters);
      card.querySelector(".preview-negative").textContent = buildNegativePrompt(scene);
      card.querySelector(".scene-title").textContent =
        `Scene ${scene.number}${scene.title ? ` — ${scene.title}` : ""} (${scene.durationSec}s)`;
      renderStats();
    };

    card.querySelectorAll("[data-field]").forEach((input) => {
      const field = input.dataset.field;
      if (field === "status") fillSelect(input, STATUSES, scene.status);
      else if (field === "shotType") fillSelect(input, SHOT_TYPES, scene.shotType);
      else if (field === "cameraMovement") fillSelect(input, CAMERA_MOVEMENTS, scene.cameraMovement);
      else input.value = scene[field] ?? "";
      input.addEventListener("input", () => {
        scene[field] = field === "durationSec" ? Number(input.value) || 0 : input.value;
        save();
        updatePreview();
      });
    });

    const checks = card.querySelector(".char-checks");
    if (!project.characters.length) {
      checks.innerHTML = '<span class="hint">Pehle character banao.</span>';
    }
    project.characters.forEach((char) => {
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.checked = scene.characterIds.includes(char.id);
      box.addEventListener("change", () => {
        scene.characterIds = box.checked
          ? [...scene.characterIds, char.id]
          : scene.characterIds.filter((id) => id !== char.id);
        save();
        updatePreview();
      });
      label.append(box, document.createTextNode(char.name || "(bina naam)"));
      checks.appendChild(label);
    });

    const copy = (text, btn) => {
      navigator.clipboard?.writeText(text).then(() => {
        const old = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = old; }, 1200);
      });
    };
    card.querySelector('[data-action="copy-image"]').addEventListener("click", (e) =>
      copy(buildImagePrompt(scene, project.characters), e.target));
    card.querySelector('[data-action="copy-video"]').addEventListener("click", (e) =>
      copy(buildVideoPrompt(scene, project.characters), e.target));
    card.querySelector('[data-action="copy-negative"]').addEventListener("click", (e) =>
      copy(buildNegativePrompt(scene), e.target));
    card.querySelector('[data-action="up"]').addEventListener("click", () => {
      project.scenes = moveScene(project.scenes, i, i - 1);
      save(); renderScenes();
    });
    card.querySelector('[data-action="down"]').addEventListener("click", () => {
      project.scenes = moveScene(project.scenes, i, i + 1);
      save(); renderScenes();
    });
    card.querySelector('[data-action="delete-scene"]').addEventListener("click", () => {
      project.scenes.splice(i, 1);
      save(); renderAll();
    });

    updatePreview();
    wrap.appendChild(node);
  });
  if (!project.scenes.length) {
    wrap.innerHTML = '<p class="hint">Abhi koi scene nahi hai. "+ Scene jodo" dabao.</p>';
  }
  renderStats();
}

function renderAll() {
  $("#project-name").value = project.name;
  $("#project-desc").value = project.description;
  $("#project-aspect").value = project.aspectRatio;
  renderCharacters();
  renderScenes();
}

$("#project-name").addEventListener("input", (e) => { project.name = e.target.value; save(); });
$("#project-desc").addEventListener("input", (e) => { project.description = e.target.value; save(); });
$("#project-aspect").addEventListener("change", (e) => { project.aspectRatio = e.target.value; save(); });

$("#btn-add-char").addEventListener("click", () => {
  project.characters.push(createCharacter({ name: `Character ${project.characters.length + 1}` }));
  save(); renderAll();
});
$("#btn-add-scene").addEventListener("click", () => {
  project.scenes.push(createScene({}, project.scenes.length));
  save(); renderAll();
});
$("#btn-example").addEventListener("click", () => {
  if (!confirm("Example project load karne se current storyboard replace ho jayega. Pakka?")) return;
  project = createProject(structuredClone(EXAMPLE_PROJECT));
  save(); renderAll();
});
$("#btn-export-md").addEventListener("click", () =>
  download(`${slug(project.name)}.md`, exportMarkdown(project), "text/markdown"));
$("#btn-export-json").addEventListener("click", () =>
  download(`${slug(project.name)}.json`, exportJSON(project), "application/json"));
$("#btn-print").addEventListener("click", () => window.print());
$("#btn-import").addEventListener("click", () => $("#file-import").click());
$("#file-import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    project = importJSON(await file.text());
    save(); renderAll();
  } catch (err) {
    alert(`Import fail: ${err.message}`);
  }
  e.target.value = "";
});

renderAll();
