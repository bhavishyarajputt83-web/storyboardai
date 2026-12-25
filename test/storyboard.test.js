import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createProject, createScene, moveScene, totalRuntimeSec, formatRuntime,
  buildImagePrompt, buildVideoPrompt, buildNegativePrompt,
  validateProject, exportMarkdown, exportJSON, importJSON,
} from "../src/storyboard.js";
import { EXAMPLE_PROJECT } from "../src/example.js";

test("example project is valid, labelled, and has 6 scenes", () => {
  const p = createProject(structuredClone(EXAMPLE_PROJECT));
  assert.deepEqual(validateProject(p), []);
  assert.equal(p.scenes.length, 6);
  assert.match(p.name, /Example/i);
  assert.equal(p.characters.length, 3);
  assert.deepEqual(p.scenes.map((s) => s.number), [1, 2, 3, 4, 5, 6]);
});

test("bundled data/example-project.json matches src/example.js", () => {
  const data = JSON.parse(readFileSync(new URL("../data/example-project.json", import.meta.url), "utf8"));
  assert.deepEqual(data, EXAMPLE_PROJECT);
});

test("runtime totals and formatting", () => {
  const scenes = [createScene({ durationSec: 8 }), createScene({ durationSec: 52 })];
  assert.equal(totalRuntimeSec(scenes), 60);
  assert.equal(formatRuntime(60), "1m 00s");
  assert.equal(formatRuntime(45), "45s");
  assert.equal(formatRuntime(0), "0s");
  assert.equal(totalRuntimeSec(createProject(structuredClone(EXAMPLE_PROJECT)).scenes), 60);
});

test("moveScene reorders and renumbers without mutating input order", () => {
  const scenes = ["A", "B", "C"].map((title, i) => createScene({ title }, i));
  const moved = moveScene(scenes, 2, 0);
  assert.deepEqual(moved.map((s) => s.title), ["C", "A", "B"]);
  assert.deepEqual(moved.map((s) => s.number), [1, 2, 3]);
  assert.deepEqual(scenes.map((s) => s.title), ["A", "B", "C"]);
  assert.deepEqual(moveScene(scenes, 0, 99).map((s) => s.title), ["B", "C", "A"]);
});

test("character locks auto-inject into image and video prompts", () => {
  const p = createProject(structuredClone(EXAMPLE_PROJECT));
  const scene = p.scenes[0];
  const img = buildImagePrompt(scene, p.characters);
  assert.match(img, /Shera \(young anthropomorphic brown lion/);
  assert.match(img, /black and red oversized hoodie/);
  assert.match(img, /Sandu \(/);
  assert.match(img, /Shot: wide/);
  const vid = buildVideoPrompt(scene, p.characters);
  assert.match(vid, /camera: dolly-in/);
  assert.match(vid, /duration: 8s/);
  assert.match(vid, /Dialogue \(Hindi\): "Kal gaon/);
  assert.match(vid, /Voices: Shera: warm young Hindi male voice/);
});

test("negative prompt merges creator extras with defaults", () => {
  assert.match(buildNegativePrompt({ negativePrompt: "no white lion" }), /^no white lion, no morphing/);
  assert.match(buildNegativePrompt({}), /^no morphing/);
});

test("validation catches bad duration, status and character references", () => {
  const bad = {
    name: "",
    characters: [{ id: "c1", name: "" }],
    scenes: [{ durationSec: 0, status: "nope", shotType: "huge", characterIds: ["ghost"] }],
  };
  const errors = validateProject(bad);
  assert.ok(errors.length >= 5, errors.join(" | "));
});

test("JSON export/import round-trips; bad JSON throws", () => {
  const p = createProject(structuredClone(EXAMPLE_PROJECT));
  const back = importJSON(exportJSON(p));
  assert.equal(back.name, p.name);
  assert.equal(back.scenes.length, 6);
  assert.equal(back.scenes[5].title, p.scenes[5].title);
  assert.throws(() => importJSON("{not json"), /not valid JSON/);
  assert.throws(() => importJSON('{"name":"","characters":[],"scenes":[]}'), /name is required/);
});

test("markdown export contains locks, scenes, prompts and runtime", () => {
  const md = exportMarkdown(createProject(structuredClone(EXAMPLE_PROJECT)));
  assert.match(md, /^# Example: Gaon Ka Mela/m);
  assert.match(md, /Total runtime: 1m 00s \(60s\)/);
  assert.match(md, /## Character locks/);
  assert.match(md, /### Scene 6 — Cliffhanger/);
  assert.match(md, /\*\*Video prompt:\*\*/);
  assert.match(md, /\*\*Negative prompt:\*\* do not reveal/);
});

test("defaults are sane for empty scene/character input", () => {
  const s = createScene();
  assert.equal(s.durationSec, 10);
  assert.equal(s.shotType, "medium");
  assert.equal(s.status, "idea");
  assert.equal(createScene({ shotType: "bogus" }).shotType, "medium");
});
