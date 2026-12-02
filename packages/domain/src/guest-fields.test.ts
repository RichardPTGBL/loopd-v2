import assert from "node:assert/strict";
import test from "node:test";
import { guestFieldsSchema, validateGuestAnswers, type GuestField } from "./guest-fields";

const textField: GuestField = {
  id: "11111111-1111-4111-8111-111111111111",
  position: 0,
  title: "Table",
  type: "text",
  required: true,
  max_length: 40,
};

const listField: GuestField = {
  id: "22222222-2222-4222-8222-222222222222",
  position: 1,
  title: "Meal",
  type: "list",
  list_options: ["Meat", "Veg"],
  allow_other: true,
};

test("guest field definitions reject unknown types and empty lists", () => {
  assert.equal(guestFieldsSchema.safeParse([{ ...textField, type: "file" }]).success, false);
  assert.equal(
    guestFieldsSchema.safeParse([{ ...listField, list_options: [] }]).success,
    false,
  );
  assert.equal(guestFieldsSchema.safeParse([textField, listField]).success, true);
});

test("guest answers enforce required rules and reject unknown fields", () => {
  assert.equal(validateGuestAnswers([textField], {}).ok, false);
  assert.equal(
    validateGuestAnswers([textField], { [textField.id]: "A1", mystery: "x" }).ok,
    false,
  );
  const ok = validateGuestAnswers([textField, listField], {
    [textField.id]: "A1",
    [listField.id]: "Fish",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data[listField.id], "Fish");
  }
});
