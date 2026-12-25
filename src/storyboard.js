// StoryboardAI core library — scene model, character-lock prompt building,
// runtime calculation, validation and Markdown/JSON export.
// Pure functions, no dependencies. Works in the browser and in Node.js.

export const STATUSES = ["idea", "scripted", "image-ready", "video-ready", "done"];
export const SHOT_TYPES = [
  "extreme-wide", "wide", "medium-wide", "medium", "medium-close-up",
  "close-up", "extreme-close-up", "over-the-shoulder", "point-of-view", "aerial",
];
export const CAMERA_MOVEMENTS = [
  "static", "pan-left", "pan-right", "tilt-up", "tilt-down", "dolly-in",
  "dolly-out", "tracking", "handheld", "crane-up", "orbit", "zoom-in", "zoom-out",
];

let counter = 0;
function makeId(prefix) {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`;
}

export function createCharacter(partial = {}) {
  return {
    id: partial.id || makeId("char"),
    name: partial.name || "",
    appearance: partial.appearance || "",
    outfit: partial.outfit || "",
    voiceNotes: partial.voiceNotes || "",
  };
}

export function createScene(partial = {}, index = 0) {
  return {
    id: partial.id || makeId("scene"),
    number: index + 1,
    title: partial.title || "",
    durationSec: Number(partial.durationSec) > 0 ? Number(partial.durationSec) : 10,
    shotType: SHOT_TYPES.includes(partial.shotType) ? partial.shotType : "medium",
    cameraMovement: CAMERA_MOVEMENTS.includes(partial.cameraMovement)
      ? partial.cameraMovement
      : "static",
    characterIds: Array.isArray(partial.characterIds) ? [...partial.characterIds] : [],
    location: partial.location || "",
    dialogueHi: partial.dialogueHi || "",
    dialogueEn: partial.dialogueEn || "",
    imagePrompt: partial.imagePrompt || "",
    videoPrompt: partial.videoPrompt || "",
    negativePrompt: partial.negativePrompt || "",
    status: STATUSES.includes(partial.status) ? partial.status : "idea",
  };
}

export function createProject(partial = {}) {
  const characters = (partial.characters || []).map((c) => createCharacter(c));
  const scenes = (partial.scenes || []).map((s, i) => createScene(s, i));
  return {
    name: partial.name || "Untitled storyboard",
    description: partial.description || "",
    aspectRatio: partial.aspectRatio || "9:16",
    language: partial.language || "hi-en",
    characters,
    scenes,
  };
}

/** Renumber scenes 1..n in array order. Returns a new array. */
export function renumberScenes(scenes) {
  return scenes.map((s, i) => ({ ...s, number: i + 1 }));
}

/** Move a scene to a new position. Returns a new, renumbered array. */
export function moveScene(scenes, fromIndex, toIndex) {
  if (fromIndex < 0 || fromIndex >= scenes.length) return renumberScenes(scenes);
  const target = Math.max(0, Math.min(scenes.length - 1, toIndex));
  const next = [...scenes];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(target, 0, moved);
  return renumberScenes(next);
}

export function totalRuntimeSec(scenes) {
  return scenes.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0);
}

export function formatRuntime(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function sceneCharacters(scene, characters) {
  const byId = new Map((characters || []).map((c) => [c.id, c]));
  return (scene.characterIds || []).map((id) => byId.get(id)).filter(Boolean);
}

/** One-line character lock text, e.g. "Shera (brown lion, red hoodie)". */
export function characterLockText(character) {
  const bits = [character.appearance, character.outfit].filter((x) => x && x.trim());
  return bits.length ? `${character.name} (${bits.join(", ")})` : character.name;
}

function joinParts(parts) {
  return parts.map((p) => (p || "").trim()).filter(Boolean).join(". ").replace(/\.\./g, ".");
}

/**
 * Build the final image prompt for a scene: the creator's own prompt plus
 * auto-injected character locks, location and shot type.
 */
export function buildImagePrompt(scene, characters) {
  const locks = sceneCharacters(scene, characters).map(characterLockText);
  return joinParts([
    scene.imagePrompt,
    locks.length ? `Characters, keep exactly consistent: ${locks.join("; ")}` : "",
    scene.location ? `Location: ${scene.location}` : "",
    `Shot: ${scene.shotType}`,
  ]);
}

/** Build the final video prompt: creator prompt + locks + camera + dialogue. */
export function buildVideoPrompt(scene, characters) {
  const chars = sceneCharacters(scene, characters);
  const locks = chars.map(characterLockText);
  const voices = chars
    .filter((c) => c.voiceNotes && c.voiceNotes.trim())
    .map((c) => `${c.name}: ${c.voiceNotes.trim()}`);
  return joinParts([
    scene.videoPrompt,
    locks.length ? `Characters, keep exactly consistent: ${locks.join("; ")}` : "",
    scene.location ? `Location: ${scene.location}` : "",
    `Shot: ${scene.shotType}, camera: ${scene.cameraMovement}, duration: ${scene.durationSec}s`,
    scene.dialogueHi ? `Dialogue (Hindi): "${scene.dialogueHi.trim()}"` : "",
    voices.length ? `Voices: ${voices.join("; ")}` : "",
  ]);
}

export const DEFAULT_NEGATIVE_PROMPT =
  "no morphing, no extra characters, no duplicate characters, no text, no watermark, no logo, no distorted hands or faces";

export function buildNegativePrompt(scene) {
  const own = (scene.negativePrompt || "").trim();
  return own ? `${own}, ${DEFAULT_NEGATIVE_PROMPT}` : DEFAULT_NEGATIVE_PROMPT;
}

/** Validate a project object. Returns an array of human-readable errors. */
export function validateProject(project) {
  const errors = [];
  if (!project || typeof project !== "object") return ["Project must be an object."];
  if (!project.name || !String(project.name).trim()) errors.push("Project name is required.");
  if (!Array.isArray(project.characters)) errors.push("characters must be an array.");
  if (!Array.isArray(project.scenes)) errors.push("scenes must be an array.");
  const charIds = new Set();
  (project.characters || []).forEach((c, i) => {
    if (!c.name || !String(c.name).trim()) errors.push(`Character ${i + 1} needs a name.`);
    if (c.id) {
      if (charIds.has(c.id)) errors.push(`Duplicate character id: ${c.id}`);
      charIds.add(c.id);
    }
  });
  (project.scenes || []).forEach((s, i) => {
    const label = `Scene ${i + 1}`;
    if (!(Number(s.durationSec) > 0)) errors.push(`${label}: duration must be above 0 seconds.`);
    if (s.shotType && !SHOT_TYPES.includes(s.shotType)) errors.push(`${label}: unknown shot type "${s.shotType}".`);
    if (s.cameraMovement && !CAMERA_MOVEMENTS.includes(s.cameraMovement)) {
      errors.push(`${label}: unknown camera movement "${s.cameraMovement}".`);
    }
    if (s.status && !STATUSES.includes(s.status)) errors.push(`${label}: unknown status "${s.status}".`);
    (s.characterIds || []).forEach((id) => {
      if (!charIds.has(id)) errors.push(`${label}: unknown character id "${id}".`);
    });
  });
  return errors;
}

export function exportJSON(project) {
  return JSON.stringify(createProject(project), null, 2);
}

/** Parse imported JSON text into a normalised project. Throws on bad input. */
export function importJSON(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON.");
  }
  if (!data || typeof data !== "object" || !String(data.name || "").trim()) {
    throw new Error("Project name is required.");
  }
  const project = createProject(data);
  const errors = validateProject(project);
  if (errors.length) throw new Error(errors.join(" "));
  return project;
}

/** Export the whole storyboard as a readable Markdown production sheet. */
export function exportMarkdown(project) {
  const p = createProject(project);
  const lines = [];
  lines.push(`# ${p.name}`);
  if (p.description) lines.push("", p.description);
  lines.push(
    "",
    `- Aspect ratio: ${p.aspectRatio}`,
    `- Scenes: ${p.scenes.length}`,
    `- Total runtime: ${formatRuntime(totalRuntimeSec(p.scenes))} (${totalRuntimeSec(p.scenes)}s)`,
    "",
    "## Character locks",
    "",
  );
  if (!p.characters.length) lines.push("_No characters yet._", "");
  for (const c of p.characters) {
    lines.push(`### ${c.name}`);
    if (c.appearance) lines.push(`- Appearance: ${c.appearance}`);
    if (c.outfit) lines.push(`- Outfit: ${c.outfit}`);
    if (c.voiceNotes) lines.push(`- Voice: ${c.voiceNotes}`);
    lines.push("");
  }
  lines.push("## Scenes", "");
  p.scenes.forEach((s) => {
    lines.push(`### Scene ${s.number}${s.title ? ` — ${s.title}` : ""}`);
    lines.push(
      `- Duration: ${s.durationSec}s | Shot: ${s.shotType} | Camera: ${s.cameraMovement} | Status: ${s.status}`,
    );
    const names = sceneCharacters(s, p.characters).map((c) => c.name);
    if (names.length) lines.push(`- Characters: ${names.join(", ")}`);
    if (s.location) lines.push(`- Location: ${s.location}`);
    if (s.dialogueHi) lines.push(`- Dialogue (Hindi): ${s.dialogueHi}`);
    if (s.dialogueEn) lines.push(`- Dialogue (English): ${s.dialogueEn}`);
    lines.push(
      "",
      `**Image prompt:** ${buildImagePrompt(s, p.characters)}`,
      "",
      `**Video prompt:** ${buildVideoPrompt(s, p.characters)}`,
      "",
      `**Negative prompt:** ${buildNegativePrompt(s)}`,
      "",
    );
  });
  return lines.join("\n").trimEnd() + "\n";
}
