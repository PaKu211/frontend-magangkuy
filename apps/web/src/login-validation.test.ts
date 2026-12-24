import assert from "node:assert/strict";
import test from "node:test";
import { hasAuthErrors, passwordStrength, validateAuthForm } from "./login-validation";

test("signin rejects empty email and password", () => {
  const errors = validateAuthForm({
    mode: "signin",
    fullName: "",
    email: "   ",
    password: "",
  });
  assert.equal(hasAuthErrors(errors), true);
  assert.equal(Boolean(errors.email), true);
  assert.equal(Boolean(errors.password), true);
  assert.equal(errors.fullName, undefined);
});

test("signin rejects malformed email and short password", () => {
  const errors = validateAuthForm({
    mode: "signin",
    fullName: "",
    email: "mahasiswa@itts",
    password: "short",
  });
  assert.equal(hasAuthErrors(errors), true);
  assert.equal(Boolean(errors.email), true);
  assert.equal(Boolean(errors.password), true);
});

test("signin accepts valid credentials", () => {
  const errors = validateAuthForm({
    mode: "signin",
    fullName: "",
    email: "budi.santoso@itts.ac.id",
    password: "Password123",
  });
  assert.equal(hasAuthErrors(errors), false);
});

test("signup requires full name and letter+number password", () => {
  const missing = validateAuthForm({
    mode: "signup",
    fullName: "A",
    email: "siti@itts.ac.id",
    password: "onlyletters",
  });
  assert.equal(hasAuthErrors(missing), true);
  assert.equal(Boolean(missing.fullName), true);
  assert.equal(Boolean(missing.password), true);

  const valid = validateAuthForm({
    mode: "signup",
    fullName: "Siti Rahma",
    email: "siti@itts.ac.id",
    password: "Password2026!",
  });
  assert.equal(hasAuthErrors(valid), false);
});

test("passwordStrength reports accurate levels", () => {
  assert.equal(passwordStrength("").level, "empty");
  assert.equal(passwordStrength("abc").level, "weak");
  assert.equal(passwordStrength("Password1").level, "medium");
  assert.equal(passwordStrength("StrongPass2026!").level, "strong");
});
