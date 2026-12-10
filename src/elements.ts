import { ButtonStyle, ComponentType, TextInputStyle } from "discord-api-types/v10"
import type { ComponentResult, JSXChild, JSXElement, PropsFromAPIType } from "./types"
import { isRawComponent, validateMessageComponents, validateModalComponents } from "./validation.js"

import type { 
  APIActionRowComponent, 
  APIBaseComponent, 
  APIButtonComponent, 
  APIButtonComponentWithCustomId, 
  APIButtonComponentWithSKUId, 
  APIButtonComponentWithURL, 
  APIChannelSelectComponent, 
  APICheckboxComponent, 
  APICheckboxGroupComponent, 
  APIComponentInActionRow,  
  APIContainerComponent, 
  APIFileComponent, 
  APIFileUploadComponent, 
  APILabelComponent, 
  APIMediaGalleryComponent, 
  APIMentionableSelectComponent, 
  APIMessageTopLevelComponent, 
  APIModalInteractionResponseCallbackComponent, 
  APIModalInteractionResponseCallbackData, 
  APIRadioGroupComponent, 
  APIRoleSelectComponent, 
  APISectionComponent, 
  APISeparatorComponent, 
  APIStringSelectComponent, 
  APITextDisplayComponent, 
  APITextInputComponent, 
  APIThumbnailComponent, 
  APIUserSelectComponent 
} from "discord-api-types/v10"

function combineStrings(
  children: (Exclude<JSXElement, null> | string)[]
): (Exclude<JSXElement, null> | string)[] {
  return children.reduce<(Exclude<JSXElement, null> | string)[]>((result, item) => {
    const last = result[result.length - 1]

    if (typeof item === "string" && typeof last === "string") {
      result[result.length - 1] = last + item
    } else {
      result.push(item)
    }

    return result
  }, [])
}

function convertStrings(
  children: (Exclude<JSXElement, null> | string)[]
): ComponentResult[] {
  return children.map(child => typeof child === "string" ?{type: 10, content: child} : child)
}

export function normalizeChildren(
  children: JSXChild
): (Exclude<JSXElement, null> | string)[] {
  if (children == null || typeof children === "boolean") return []
  if (Array.isArray(children)) return children.flatMap(normalizeChildren)
  return [children]
}

export function filterChildren(
  children: JSXChild,
  allowedTypes?: (ComponentResult["type"] | "string")[],
  shouldConvertStrings?: boolean,
  parentName = "component"
): (Exclude<JSXElement, null> | string)[] {
  const normalized = combineStrings(normalizeChildren(children!))
  if(!allowedTypes || !allowedTypes.length) return normalized
  const filtered = normalized.map((child, index) => {
    const allowed = typeof child === "string"
      ? allowedTypes.includes("string")
      : isRawComponent(child) || allowedTypes.includes(child.type)
    if (!allowed) {
      const childName = typeof child === "string"
        ? "text"
        : ComponentType[child.type] ?? `component type ${child.type}`
      const expected = allowedTypes.map(type => type === "string" ? "text" : ComponentType[type] ?? `component type ${type}`).join(", ")
      throw new Error(`${parentName} child ${index + 1}: ${childName} is not allowed here (expected ${expected})`)
    }
    return child
  })
  if(!shouldConvertStrings) return filtered
  return convertStrings(filtered)
}

export function MessageComponent
<T extends APIBaseComponent<C>, C extends ComponentType, P extends Record<string,unknown> & {
    children?: JSXChild
} = PropsFromAPIType<T>>
(type: C, props: P, childrenFilter?: (ComponentResult["type"] | "string")[]): T 
{
  let childrenProp: Record<string, unknown> = {}
  let restProps: Record<string, unknown> = props
  
  if(!("children" in props)) return {type, ...childrenProp, ...restProps} as T
  
  const {children, ...rest} = props
  restProps = rest
  const normalizedChildren = normalizeChildren(children!)
  const componentName = ComponentType[type] ?? `component type ${type}`

  if (!childrenFilter?.length) {
    if (normalizedChildren.length) {
      throw new Error(`${componentName} does not accept children`)
    }
    return {type, ...restProps} as T
  }

  // TODO: handle these special cases in thier components rather than the common handler
  if(type === ComponentType.TextDisplay) {
    const filtered = filterChildren(children!, childrenFilter, false, componentName) as string[] // We know the result will be a string[] because of our requirements for TextDisplay
    childrenProp = { content: filtered[0] } // We know that a string[] will come out of filterChildren with a single combined member
  } else if(type === ComponentType.Label) {
    const filtered = filterChildren(children!, childrenFilter, false, componentName)
    if (filtered.length !== 1) throw new Error(`${componentName} must have exactly one child`)
    childrenProp = { component: filtered[0] }
  } else {
    childrenProp = { components: filterChildren(children!, childrenFilter, true, componentName) } // convert bare text into text display components
  }
  
  return {type, ...restProps, ...childrenProp} as T
}

export function MessageObject(components: JSXChild): APIMessageTopLevelComponent[] {
  const converted = convertStrings(combineStrings(normalizeChildren(components)))
  validateMessageComponents(converted)
  return converted as APIMessageTopLevelComponent[]
}

export function ModalObject(custom_id: string, title: string, components: JSXChild): APIModalInteractionResponseCallbackData {
  const converted = convertStrings(combineStrings(normalizeChildren(components)))
  validateModalComponents(custom_id, title, converted)
  const modalComponents = converted as APIModalInteractionResponseCallbackComponent[]
  return {title, custom_id, components: modalComponents}
}

export type ContainerProps = PropsFromAPIType<APIContainerComponent>
export const Container = (props: ContainerProps): APIContainerComponent => 
  MessageComponent<APIContainerComponent, ComponentType.Container>(ComponentType.Container, props, [
    ComponentType.ActionRow,
    ComponentType.File,
    ComponentType.MediaGallery,
    ComponentType.Section,
    ComponentType.Separator,
    ComponentType.TextDisplay,
    "string"
  ])

export type ActionRowProps = PropsFromAPIType<APIActionRowComponent<APIComponentInActionRow>>
export const ActionRow = (props: ActionRowProps): APIActionRowComponent<APIComponentInActionRow> => 
  MessageComponent<APIActionRowComponent<APIComponentInActionRow>, ComponentType.ActionRow>(ComponentType.ActionRow, props, [
    ComponentType.TextInput,
    ComponentType.Button,
    ComponentType.ChannelSelect,
    ComponentType.RoleSelect,
    ComponentType.UserSelect,
    ComponentType.MentionableSelect,
    ComponentType.StringSelect
  ])

export type ButtonProps = PropsFromAPIType<APIButtonComponent>
export const Button = (props: ButtonProps): APIButtonComponent => 
  MessageComponent<APIButtonComponent, ComponentType.Button, ButtonProps>(ComponentType.Button, props)

export type ThumbnailProps = PropsFromAPIType<APIThumbnailComponent>
export const Thumbnail = (props: ThumbnailProps): APIThumbnailComponent => 
  MessageComponent<APIThumbnailComponent, ComponentType.Thumbnail>(ComponentType.Thumbnail, props)

export type TextDisplayProps = Omit<PropsFromAPIType<APITextDisplayComponent>,"content"> & {
    children?: JSXChild
    content?: string
}
export const TextDisplay = (props: TextDisplayProps): APITextDisplayComponent => 
  MessageComponent<APITextDisplayComponent, ComponentType.TextDisplay, TextDisplayProps>(ComponentType.TextDisplay, props, ["string"])

export type SectionProps = Omit<PropsFromAPIType<APISectionComponent>, "accessory"> & { accessory: JSXChild }
export const Section = (props: SectionProps): APISectionComponent => 
  MessageComponent<APISectionComponent, ComponentType.Section, SectionProps>(ComponentType.Section, props, [ComponentType.TextDisplay])

export type SeparatorProps = PropsFromAPIType<APISeparatorComponent>
export const Separator = (props: SeparatorProps): APISeparatorComponent => 
  MessageComponent<APISeparatorComponent, ComponentType.Separator>(ComponentType.Separator, props)

export type FileProps = PropsFromAPIType<APIFileComponent>
export const File = (props: FileProps): APIFileComponent => 
  MessageComponent<APIFileComponent, ComponentType.File>(ComponentType.File, props)

export type FileUploadProps = PropsFromAPIType<APIFileUploadComponent>
export const FileUpload = (props: FileUploadProps): APIFileUploadComponent => 
  MessageComponent<APIFileUploadComponent, ComponentType.FileUpload>(ComponentType.FileUpload, props)

export type MediaGalleryProps = PropsFromAPIType<APIMediaGalleryComponent>
export const MediaGallery = (props: MediaGalleryProps): APIMediaGalleryComponent => 
  MessageComponent<APIMediaGalleryComponent, ComponentType.MediaGallery>(ComponentType.MediaGallery, props)

export type CheckboxProps = PropsFromAPIType<APICheckboxComponent>
export const Checkbox = (props: CheckboxProps): APICheckboxComponent => 
  MessageComponent<APICheckboxComponent, ComponentType.Checkbox>(ComponentType.Checkbox, props)

export type CheckboxGroupProps = PropsFromAPIType<APICheckboxGroupComponent>
export const CheckboxGroup = (props: CheckboxGroupProps): APICheckboxGroupComponent => 
  MessageComponent<APICheckboxGroupComponent ,ComponentType.CheckboxGroup>(ComponentType.CheckboxGroup, props)

export type RadioGroupProps = PropsFromAPIType<APIRadioGroupComponent>
export const RadioGroup = (props: RadioGroupProps): APIRadioGroupComponent => 
  MessageComponent<APIRadioGroupComponent ,ComponentType.RadioGroup>(ComponentType.RadioGroup, props)

export type MentionableSelectProps = PropsFromAPIType<APIMentionableSelectComponent>
export const MentionableSelect = (props: MentionableSelectProps): APIMentionableSelectComponent => 
  MessageComponent<APIMentionableSelectComponent, ComponentType.MentionableSelect>(ComponentType.MentionableSelect, props)

export type UserSelectProps = PropsFromAPIType<APIUserSelectComponent>
export const UserSelect = (props: UserSelectProps): APIUserSelectComponent => 
  MessageComponent<APIUserSelectComponent, ComponentType.UserSelect>(ComponentType.UserSelect, props)

export type RoleSelectProps = PropsFromAPIType<APIRoleSelectComponent>
export const RoleSelect = (props: RoleSelectProps): APIRoleSelectComponent => 
  MessageComponent<APIRoleSelectComponent, ComponentType.RoleSelect>(ComponentType.RoleSelect, props)

export type ChannelSelectProps = PropsFromAPIType<APIChannelSelectComponent>
export const ChannelSelect = (props: ChannelSelectProps): APIChannelSelectComponent => 
  MessageComponent<APIChannelSelectComponent, ComponentType.ChannelSelect>(ComponentType.ChannelSelect, props)

export type StringSelectProps = PropsFromAPIType<APIStringSelectComponent>
export const StringSelect = (props: StringSelectProps): APIStringSelectComponent => 
  MessageComponent<APIStringSelectComponent, ComponentType.StringSelect>(ComponentType.StringSelect, props)

export type LabelProps = Omit<PropsFromAPIType<APILabelComponent>, "component"> & {children: JSXChild }
export const Label = (props: LabelProps): APILabelComponent => 
  MessageComponent<APILabelComponent, ComponentType.Label, LabelProps>(ComponentType.Label, props, [
    ComponentType.TextInput,
    ComponentType.Checkbox,
    ComponentType.CheckboxGroup,
    ComponentType.RadioGroup,
    ComponentType.FileUpload,
    ComponentType.ChannelSelect,
    ComponentType.RoleSelect,
    ComponentType.UserSelect,
    ComponentType.MentionableSelect,
    ComponentType.StringSelect
  ])

export type TextInputProps = PropsFromAPIType<APITextInputComponent>
export const TextInput = (props: TextInputProps): APITextInputComponent => 
  MessageComponent<APITextInputComponent, ComponentType.TextInput>(ComponentType.TextInput, props)

// Shorthand/Convenience Elements

export const Text = TextDisplay // Alias

export type InteractButtonProps = Omit<PropsFromAPIType<APIButtonComponentWithCustomId>, "style">
export const PrimaryButton = (props: InteractButtonProps) => Button({...props, style: ButtonStyle.Primary})
export const SecondaryButton = (props: InteractButtonProps) => Button({...props, style: ButtonStyle.Secondary})
export const SuccessButton = (props: InteractButtonProps) => Button({...props, style: ButtonStyle.Success})
export const DangerButton = (props: InteractButtonProps) => Button({...props, style: ButtonStyle.Danger})

export type LinkButtonProps = Omit<PropsFromAPIType<APIButtonComponentWithURL>, "style">
export const LinkButton = (props: LinkButtonProps) => Button({...props, style: ButtonStyle.Link})
export const Link = LinkButton // Alias

export type PremiumButtonProps = Omit<PropsFromAPIType<APIButtonComponentWithSKUId>, "style">
export const PremiumButton = (props: PremiumButtonProps) => Button({...props, style: ButtonStyle.Premium})

export type CompactSectionProps<T> = Omit<T, "children"> & {children?: JSXChild}

export type ButtonSectionProps = CompactSectionProps<ButtonProps>
export const ButtonSection = (props: ButtonSectionProps) => {
  const {children, ...rest} = props

  return Section({
    children,
    accessory: Button(rest as ButtonProps)
  })
}

export type InteractButtonSectionProps = CompactSectionProps<InteractButtonProps>
export const PrimaryButtonSection = (props: InteractButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Primary})
export const SecondaryButtonSection = (props: InteractButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Secondary})
export const SuccessButtonSection = (props: InteractButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Success})
export const DangerButtonSection = (props: InteractButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Danger})

export type LinkButtonSectionProps = CompactSectionProps<LinkButtonProps>
export const LinkButtonSection = (props: LinkButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Link})

export type PremiumButtonSectionProps = CompactSectionProps<PremiumButtonProps>
export const PremiumButtonSection = (props: PremiumButtonSectionProps) => ButtonSection({...props, style: ButtonStyle.Premium})

export type ThumbnailSectionProps = CompactSectionProps<ThumbnailProps>
export const ThumbnailSection = (props: ThumbnailSectionProps) => Section({
  children: props.children,
  accessory: Thumbnail(props)
})

export type ModalLabelComponentProps<T> = Omit<T & LabelProps, "children">

export type ModalTextInputProps = Omit<ModalLabelComponentProps<TextInputProps>, "style">
export const ModalTextInput = (props: ModalTextInputProps) => Label({...props, children: TextInput({...props, style: TextInputStyle.Short})})
export const ModalTextArea = (props: ModalTextInputProps) => Label({...props, children: TextInput({...props, style: TextInputStyle.Paragraph})})

export type ModalCheckboxProps = ModalLabelComponentProps<CheckboxProps>
export const ModalCheckbox = (props: ModalCheckboxProps) => Label({...props, children: Checkbox({...props})})

export type ModalCheckboxGroupProps = ModalLabelComponentProps<CheckboxGroupProps>
export const ModalCheckboxGroup = (props: ModalCheckboxGroupProps) => Label({...props, children: CheckboxGroup({...props})})

export type ModalRadioGroupProps = ModalLabelComponentProps<RadioGroupProps>
export const ModalRadioGroup = (props: ModalRadioGroupProps) => Label({...props, children: RadioGroup({...props})})

export type ModalFileUploadProps = ModalLabelComponentProps<FileUploadProps>
export const ModalFileUpload = (props: ModalFileUploadProps) => Label({...props, children: FileUpload({...props})})

export type ModalRoleSelectProps = ModalLabelComponentProps<RoleSelectProps>
export const ModalRoleSelect = (props: ModalRoleSelectProps) => Label({...props, children: RoleSelect({...props})})

export type ModalChannelSelectProps = ModalLabelComponentProps<ChannelSelectProps>
export const ModalChannelSelect = (props: ModalChannelSelectProps) => Label({...props, children: ChannelSelect({...props})})

export type ModalUserSelectProps = ModalLabelComponentProps<UserSelectProps>
export const ModalUserSelect = (props: ModalUserSelectProps) => Label({...props, children: UserSelect({...props})})

export type ModalMentionableSelectProps = ModalLabelComponentProps<MentionableSelectProps>
export const ModalMentionableSelect = (props: ModalMentionableSelectProps) => Label({...props, children: MentionableSelect({...props})})

export type ModalStringSelectProps = ModalLabelComponentProps<StringSelectProps>
export const ModalStringSelect = (props: ModalStringSelectProps) => Label({...props, children: StringSelect({...props})})
