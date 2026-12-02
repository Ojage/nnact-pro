export type Option = {
    label: string
    value: string
}

export interface MultiSelectProps {
    options: Option[]
    selected: string[]
    onChange: (selected: string[]) => void
    placeholder?: string
    searchPlaceholder?: string
    className?: string
    allowCreate?: boolean
    onCreate?: (value: string) => void
}
