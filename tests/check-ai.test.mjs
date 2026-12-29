import assert from "node:assert/strict";
import test from "node:test";
import { checkAi } from "../tools/check-ai.mjs";

test("offline AI check reports missing settings without printing keys or endpoint", () => {
  const env = {
    AI_PROVIDER: "openai-compatible",
    AI_BASE_URL: "https://private.example/v1",
    AI_MODEL: "example",
    AI_API_KEY: "synthetic-key",
    KEENABLE_MODE: "off",
  };
  assert.equal(checkAi(env).ok, false);
  assert.match(checkAi(env).message, /AI_DAILY_LIMIT/);
  const valid = { ...env, AI_DAILY_LIMIT: "5" };
  assert.equal(checkAi(valid).ok, true);
  assert.doesNotMatch(checkAi(valid).message, /synthetic-key|private.example/);
  assert.equal(checkAi({ ...valid, AI_API_KEY: "<kunci>" }).ok, false);
  assert.equal(checkAi({ ...valid, KEENABLE_MODE: "keyed" }).ok, false);
  assert.equal(checkAi({ AI_PROVIDER: "off" }).ok, true);
});

test("OpenRouter Free needs its own key, defaults to 20 and cannot raise that cap", () => {
  const env = { AI_PROVIDER: "openrouter-free", KEENABLE_MODE: "auto" };
  assert.equal(checkAi({ ...env, AI_API_KEY: "generic" }).ok, false);
  const ready = { ...env, OPENROUTER_API_KEY: "synthetic-free" };
  assert.match(checkAi(ready).message, /openrouter\/free.*20/);
  assert.equal(checkAi({ ...ready, AI_DAILY_LIMIT: "21" }).ok, false);
  assert.doesNotMatch(checkAi(ready).message, /synthetic-free/);
});
