# @staci/discord-jsx-runtime

`@staci/discord-jsx-runtime` is a small TypeScript JSX runtime for **constructing Discord component payloads**. JSX describes the component tree; the runtime turns it into API-shaped objects that your bot can send.

It is not a React renderer. It does not mount components, manage state, handle interactions, or send HTTP requests. Your command and interaction handlers remain responsible for those parts.

## Why JSX for Discord components?

The same nested component message can be written as raw JSON, with Discord.js builders, or as JSX. Here is a Components V2 message with a container, a text heading, and a button row.

### Raw Discord JSON

```ts
const message = {
  flags: 1 << 15, // MessageFlags.IsComponentsV2
  components: [
    {
      type: 17, // Container
      components: [
        {
          type: 10, // Text Display
          content: "Join Acme Guild",
        },
        {
          type: 1, // Action Row
          components: [
            {
              type: 2, // Button
              custom_id: "guild:join",
              label: "Join",
              style: 1, // Primary
            },
          ],
        },
      ],
    },
  ],
}

await interaction.reply(message)
```

This is the API payload in its most direct form, which is useful when you need to see or control every field. As layouts grow, numeric types and nested arrays make the structure harder to scan. Reuse is possible with helper functions, but those functions still have to assemble and keep the raw object shape correct.

### Discord.js builders

```ts
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  TextDisplayBuilder,
} from "discord.js"

const joinButton = new ButtonBuilder()
  .setCustomId("guild:join")
  .setLabel("Join")
  .setStyle(ButtonStyle.Primary)

const container = new ContainerBuilder()
  .addTextDisplayComponents(
    new TextDisplayBuilder().setContent("Join Acme Guild"),
  )
  .addActionRowComponents(
    new ActionRowBuilder().addComponents(joinButton),
  )

await interaction.reply({
  flags: MessageFlags.IsComponentsV2,
  components: [container],
})
```

Builders provide typed methods and fit naturally into Discord.js sending workflows. They are a good choice when you want explicit setters, builder-side validation, or already use builders throughout your bot. The tradeoff is more code for a deeply nested layout, and reusable layouts usually need builder factory functions.

### This JSX runtime

```tsx
import { MessageFlags } from "discord.js"
import {
  ActionRow,
  Container,
  MessageObject,
  PrimaryButton,
  TextDisplay,
} from "@staci/discord-jsx-runtime"

const components = MessageObject(
  <Container>
    <TextDisplay>Join Acme Guild</TextDisplay>
    <ActionRow>
      <PrimaryButton custom_id="guild:join" label="Join" />
    </ActionRow>
  </Container>,
)

await interaction.reply({
  flags: MessageFlags.IsComponentsV2,
  components,
})
```

The JSX nesting mirrors the Discord layout, and `MessageObject` returns plain API-shaped component objects. That makes larger trees easier to review and allows reusable component functions to accept ordinary props:

```tsx
type JoinPanelProps = {
  guildName: string
  customId: string
}

function JoinPanel({ guildName, customId }: JoinPanelProps) {
  return (
    <Container>
      <TextDisplay>Join {guildName}</TextDisplay>
      <ActionRow>
        <PrimaryButton custom_id={customId} label="Join" />
      </ActionRow>
    </Container>
  )
}

const components = MessageObject(
  <JoinPanel guildName="Acme Guild" customId="guild:join" />,
)
```

Raw JSON, builders, and JSX can all be factored into reusable functions. JSX makes the reusable part look like the component tree itself; builders keep the construction in method calls; raw JSON leaves the object assembly visible. JSX adds a TypeScript JSX configuration step, and the result is still a payload—not a live component with React state or lifecycle behavior.

| Approach | Readability as nesting grows | Maintenance and validation | Reuse |
| --- | --- | --- | --- |
| Raw JSON | Exact API structure, but nested arrays and numeric type values are easy to misread. | You own field names, legal placement, and runtime correctness. | Helper functions work, though they construct raw objects directly. |
| Discord.js builders | Explicit method chains; verbosity grows with each nested component. | Typed setters and builder validation help catch mistakes. | Factory functions can return configured builders. |
| JSX runtime | Markup follows the visual component hierarchy and is concise for nested layouts. | Runtime checks required fields, supported nesting, duplicate IDs, and documented limits; output stays API-shaped. | Small component functions accept props and can be composed like ordinary functions. |

## Install and configure TypeScript

```sh
npm install @staci/discord-jsx-runtime
```

Use `.tsx` files and enable the automatic JSX runtime. For a Node.js ESM project, a typical `tsconfig.json` includes:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "jsx": "react-jsx",
    "jsxImportSource": "@staci/discord-jsx-runtime"
  }
}
```

The runtime provides component tags such as `Container`, `ActionRow`, `TextDisplay`, `Section`, `Button`, selects, and modal controls. It deliberately does not implement HTML tags such as `<div>`.

### Use the JSX runtime in selected files

In a larger React project, keep the existing project-wide JSX runtime and opt in only the `.tsx` files that build Discord payloads. Put this pragma at the top of each such file, before imports:

```tsx
/** @jsxImportSource @staci/discord-jsx-runtime */

import { Container, MessageObject, TextDisplay } from "@staci/discord-jsx-runtime"

export function makeStatusMessage() {
  return MessageObject(
    <Container>
      <TextDisplay>Service is ready.</TextDisplay>
    </Container>,
  )
}
```

The compiler must use the automatic JSX runtime (`"jsx": "react-jsx"` or `"react-jsxdev"`) and honor the `@jsxImportSource` pragma. The pragma applies to every JSX expression in that file, so keep Discord-payload JSX in its own file; other files continue using the app's configured React runtime.

## Compatibility

- **Node.js:** Node 22 or newer. This is the oldest Node.js LTS line still supported by the Node project for this 0.1 release.
- **TypeScript:** The JSX automatic runtime requires TypeScript 4.1 or newer. The package is built and its type tests currently run with TypeScript 7.0.2; older compiler versions are not yet exercised by the test command.
- **Discord API types:** The runtime targets Discord API v10 and depends on `discord-api-types` `^0.38.58` (the `0.38.x` line).

For TypeScript module resolution, use `NodeNext` or `Node16` with TypeScript 4.7+, or `Bundler` with TypeScript 5.0+. The package includes `typesVersions` mappings for the JSX runtime subpaths for older TypeScript resolvers.

## Message output

`MessageObject` takes one component, an array of components, or text and returns an `APIMessageTopLevelComponent[]`. It does not return a whole message object:

```ts
const components = MessageObject(<TextDisplay>Setup complete.</TextDisplay>)

await interaction.reply({
  flags: MessageFlags.IsComponentsV2,
  components,
})
```

Components V2 messages require the `IS_COMPONENTS_V2` message flag (`MessageFlags.IsComponentsV2`, value `32768`). Discord disallows combining this flag with traditional `content`, `embeds`, `poll`, or stickers. The runtime builds and validates the `components` array; the bot supplies the flag and sends the response. See Discord's [Component Reference](https://discord.com/developers/docs/components/reference) and [Discord.js message options](https://discord.js.org/docs/packages/discord.js/main/MessageCreateOptions%3AInterface).

The message builder validates the component tree when `MessageObject` is called. Errors include the component path, for example `components[0].components[1]`. Checks include required fields and valid nesting, button and select rules, unique interactive `custom_id` values and component `id` values, the 40-component message budget, and the combined 4,000-character Text Display limit.

## Modal output

`ModalObject(custom_id, title, components)` returns modal callback data with the shape `{ title, custom_id, components }`. It does not add the interaction callback envelope or show the modal:

```tsx
import {
  Label,
  ModalObject,
  TextDisplay,
  TextInput,
} from "@staci/discord-jsx-runtime"

const modal = ModalObject(
  "profile:edit",
  "Edit profile",
  <>
    <TextDisplay>Choose a display name.</TextDisplay>
    <Label label="Display name">
      <TextInput custom_id="profile:display-name" style={1} />
    </Label>
  </>,
)

await interaction.showModal(modal)
```

The bot still owns the interaction lifecycle: when and how to respond, how to receive submissions, and how to update or reply to messages. The modal builder validates its fields, nesting, component IDs, text limit, and the one-to-five top-level component limit.

## Raw payload escape hatch

Use `RawComponent` to intentionally pass a hand-authored component through without runtime validation. This is useful for a Discord component that the runtime does not yet know about:

```ts
import { MessageObject, RawComponent } from "@staci/discord-jsx-runtime"

const futureComponent = RawComponent({
  type: 99,
  custom_payload: "Discord component fields go here",
})

const components = MessageObject(futureComponent)
```

`RawComponent` skips validation for that component and its subtree. The returned value is passed through as provided, so the caller is responsible for ensuring Discord accepts it.

## Useful exports

- **Message builders:** `MessageObject`, `Container`, `ActionRow`, `Section`, `TextDisplay`, `Separator`, `MediaGallery`, `File`, and `Thumbnail`.
- **Interactive components:** `Button`, `PrimaryButton`, `SecondaryButton`, `SuccessButton`, `DangerButton`, `LinkButton`, `PremiumButton`, and the select components.
- **Modal components:** `ModalObject`, `Label`, `TextInput`, `ModalTextInput`, `ModalTextArea`, `ModalCheckbox`, `ModalCheckboxGroup`, `ModalRadioGroup`, and modal select/file upload helpers.
- **Composition:** `Fragment` and ordinary TypeScript component functions.
- **Advanced payloads:** `RawComponent`.

The package targets Node.js 22 or later and uses `discord-api-types/v10` for Discord payload types. See `package.json` for the dependency range and build/test scripts.
