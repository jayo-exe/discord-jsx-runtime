/** @jsxImportSource ../src */

import { Button, Container, Label, ModalObject, TextDisplay, TextInput } from "../src/index.js"

const validLayout = (
  <Container>
    <TextDisplay>Valid JSX</TextDisplay>
  </Container>
)

void validLayout

function ReusablePanel(props: { title: string; id: string }) {
  return (
    <Container>
      <TextDisplay>{props.title}</TextDisplay>
      <Button custom_id={props.id} label="Open" style={1} />
    </Container>
  )
}

const reusablePanel = <ReusablePanel title="Panel" id="open-panel" />
void reusablePanel

const modalContent = (
  <>
    <TextDisplay>Choose a display name.</TextDisplay>
    <Label label="Display name">
      <TextInput custom_id="profile:display-name" style={1} />
    </Label>
  </>
)
void modalContent
const modalData = ModalObject("profile:edit", "Edit profile", modalContent)
void modalData

// @ts-expect-error Intrinsic HTML tags are not implemented by this runtime.
const invalidIntrinsic = <div />
void invalidIntrinsic

// @ts-expect-error Buttons are leaf components and cannot receive JSX children.
const invalidButtonChildren = <Button custom_id="save" label="Save" style={1}>Save</Button>
void invalidButtonChildren

// @ts-expect-error The direct props API also excludes children on buttons.
Button({ custom_id: "save", label: "Save", style: 1, children: "Save" })
