import assert from "node:assert/strict"
import test from "node:test"
import { ButtonStyle, ComponentType, TextInputStyle } from "discord-api-types/v10"
import {
  ActionRow,
  Button,
  Container,
  Fragment,
  Label,
  MessageObject,
  ModalObject,
  RawComponent,
  Section,
  TextDisplay,
  TextInput
} from "../dist/index.js"

const button = (custom_id, style = ButtonStyle.Primary) => Button({
  custom_id,
  label: custom_id,
  style
})

test("Fragment preserves empty strings and omits false branches", () => {
  assert.deepEqual(Fragment({ children: "" }), [""])
  assert.deepEqual(Fragment({ if: false, children: "hidden" }), [])
  assert.deepEqual(Fragment({ children: [false, ["shown", null]] }), ["shown"])
  assert.deepEqual(MessageObject(Fragment({ children: "" })), [
    { type: ComponentType.TextDisplay, content: "" }
  ])
})

test("nested text is combined into a Text Display", () => {
  const message = MessageObject(Container({ children: ["hello", " ", "world"] }))
  assert.deepEqual(message[0].components, [
    { type: ComponentType.TextDisplay, content: "hello world" }
  ])
})

test("conditional and nested component layouts produce API-shaped messages", () => {
  const contents = [
    TextDisplay({ children: "Account settings" }),
    false,
    Section({
      children: TextDisplay({ children: "Manage your account" }),
      accessory: button("settings")
    })
  ]
  const message = MessageObject(Container({ children: contents }))

  assert.equal(message.length, 1)
  assert.equal(message[0].type, ComponentType.Container)
  assert.equal(message[0].components.length, 2)
  assert.equal(message[0].components[1].accessory.custom_id, "settings")
})

test("action rows accept up to five buttons", () => {
  const row = ActionRow({ children: Array.from({ length: 5 }, (_, index) => button(`button-${index}`)) })
  assert.equal(MessageObject(row)[0].components.length, 5)
})

test("misplaced components and missing required fields report useful paths", () => {
  assert.throws(() => Container({ children: button("misplaced") }), /Container child 1: Button/)
  assert.throws(() => MessageObject(button("top-level")), /components\[0\].*Button is not allowed/)
  assert.throws(() => MessageObject(ActionRow({ children: Button({ custom_id: "missing-style", label: "Missing" }) })), /components\[0\]\.components\[0\]\.style/)
})

test("duplicate interactive IDs are rejected", () => {
  const row = ActionRow({ children: [button("same-id"), button("same-id")] })
  assert.throws(() => MessageObject(row), /custom_id.*already used/)
})

test("message component and text limits are enforced", () => {
  const tooManyRows = Array.from({ length: 8 }, (_, rowIndex) =>
    ActionRow({ children: Array.from({ length: 5 }, (_, buttonIndex) => button(`r${rowIndex}-b${buttonIndex}`)) })
  )
  assert.throws(() => MessageObject(tooManyRows), /40 component limit/)
  assert.throws(() => MessageObject(TextDisplay({ content: "x".repeat(4001) })), /4000 characters/)
})

test("modal output accepts supported fields and rejects message-only components", () => {
  const modal = ModalObject("account-modal", "Account", [
    TextDisplay({ children: "Update your account details." }),
    Label({
      label: "Display name",
      children: TextInput({ custom_id: "display-name", style: TextInputStyle.Short })
    })
  ])
  assert.equal(modal.custom_id, "account-modal")
  assert.equal(modal.components[0].content, "Update your account details.")
  assert.equal(modal.components[1].component.custom_id, "display-name")

  assert.throws(() => ModalObject("bad-modal", "Bad", Container({ children: "not modal content" })), /Container is not allowed/)
})

test("modal field count and interactive IDs are validated", () => {
  const fields = Array.from({ length: 6 }, (_, index) => Label({
    label: `Field ${index}`,
    children: TextInput({ custom_id: `field-${index}`, style: TextInputStyle.Short })
  }))
  assert.throws(() => ModalObject("too-many", "Too many", fields), /components.*1 to 5/)

  const duplicateIds = ["first", "second"].map(label => Label({
    label,
    children: TextInput({ custom_id: "duplicate", style: TextInputStyle.Short })
  }))
  assert.throws(() => ModalObject("duplicate-modal", "Duplicate", duplicateIds), /custom_id.*already used/)
})

test("Label rejects multiple children instead of silently keeping the first", () => {
  assert.throws(() => Label({ label: "Choice", children: [
    TextInput({ custom_id: "first", style: TextInputStyle.Short }),
    TextInput({ custom_id: "second", style: TextInputStyle.Short })
  ] }), /Label must have exactly one child/)
})

test("RawComponent explicitly bypasses validation for raw component trees", () => {
  const raw = RawComponent({ type: 999, custom_payload: true })
  assert.deepEqual(MessageObject(raw), [{ type: 999, custom_payload: true }])
})
