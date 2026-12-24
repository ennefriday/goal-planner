import { InputError } from '@goalwren/data'
import { useLive } from '@goalwren/data/react'
import {
  Button,
  ConfirmSheet,
  Disclosure,
  FieldError,
  Sheet,
  TextField,
} from '@goalwren/ui/components'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { BelongsTo, type Parent } from '../links/belongs-to'
import { problemOf } from '../problem'
import { isChanged } from './form'

/** What every step has. */
interface StepForm {
  title: string
  parent: Parent
}

type StepSheetProps<F extends StepForm> = {
  open: boolean
  onClose: () => void
  thing: 'plan' | 'milestone'
  isNew: boolean
  placeholder: string
  /** What the form starts with. */
  start: F
  parents: readonly NonNullable<Parent>['type'][]
  onSave: (form: F, before: F) => Promise<unknown>
  /** The parts that open and close, between the name and "Belongs to". */
  parts: readonly {
    label: string
    /** What is chosen now, readable while it is closed. */
    value: (form: F) => string
    /** The names the storage layer has for what is inside. */
    fields: readonly (keyof F)[]
    content: (props: PartProps<F>) => ReactNode
  }[]
}

export type PartProps<F> = {
  form: F
  set: (change: Partial<F>) => void
  errors: Record<string, string>
}

/** Adds or edits a plan or milestone. Only the name is needed. Give it a new `key` each time it opens. */
export function StepSheet<F extends StepForm>({
  open,
  onClose,
  thing,
  isNew,
  placeholder,
  start,
  parents,
  onSave,
  parts,
}: StepSheetProps<F>) {
  const [before] = useState(start)
  const [form, setForm] = useState(before)
  const [opened, setOpened] = useState<readonly string[]>([])
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [asking, setAsking] = useState(false)
  const formId = useId()
  const formBox = useRef<HTMLFormElement>(null)
  const nameField = useRef<HTMLInputElement>(null)
  const parentName = useParentName(form.parent)

  const set = (change: Partial<F>) => {
    setForm((now) => ({ ...now, ...change }))
    setErrors({})
  }
  const toggle = (label: string) =>
    setOpened((now) =>
      now.includes(label) ? now.filter((each) => each !== label) : [...now, label],
    )

  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formBox.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    try {
      await onSave(form, before)
      onClose()
    } catch (error) {
      const wrong = error instanceof InputError ? error.fields : {}
      const inside = parts.filter(({ fields }) => fields.some((field) => String(field) in wrong))
      setOpened((now) => [...new Set([...now, ...inside.map(({ label }) => label)])])
      setErrors(Object.keys(wrong).length ? wrong : { form: problemOf(error) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={() => (isChanged(form, before) ? setAsking(true) : onClose())}
        title={isNew ? `Add a ${thing}` : `Edit ${thing}`}
        initialFocus={isNew ? nameField : undefined}
        footer={
          <>
            {errors.form && <FieldError>{errors.form}</FieldError>}
            <Button type="submit" form={formId} loading={saving}>
              {isNew ? `Add ${thing}` : 'Save changes'}
            </Button>
          </>
        }
      >
        <form ref={formBox} id={formId} noValidate onSubmit={save}>
          <div className="pb-5">
            <TextField
              ref={nameField}
              label="Name"
              name="title"
              placeholder={placeholder}
              enterKeyHint="done"
              value={form.title}
              onChange={(event) => set({ title: event.target.value } as Partial<F>)}
              error={errors.title}
            />
          </div>
          {parts.map(({ label, value, content }) => (
            <Disclosure
              key={label}
              label={label}
              value={value(form)}
              open={opened.includes(label)}
              onToggle={() => toggle(label)}
            >
              {content({ form, set, errors })}
            </Disclosure>
          ))}
          <Disclosure
            label="Belongs to"
            value={parentName}
            open={opened.includes('Belongs to')}
            onToggle={() => toggle('Belongs to')}
          >
            <BelongsTo
              value={form.parent}
              onChange={(to) => set({ parent: to && { type: to.type, id: to.id } } as Partial<F>)}
              types={parents}
              error={errors.parent}
            />
          </Disclosure>
        </form>
      </Sheet>
      <ConfirmSheet
        open={asking}
        onClose={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false)
          onClose()
        }}
        title={isNew ? `Leave this ${thing}?` : 'Leave without saving?'}
        confirmLabel={isNew ? `Discard ${thing}` : 'Discard changes'}
        cancelLabel="Keep editing"
      >
        {isNew ? 'It hasn’t been added yet.' : 'Your changes will be lost.'}
      </ConfirmSheet>
    </>
  )
}

/** The name of what something belongs to. */
export function useParentName(parent: Parent): string {
  const { value } = useLive(
    async ({ goals, plans }) => {
      if (parent?.type === 'goals') return (await goals.get(parent.id))?.goal.title
      if (parent?.type === 'plans') return (await plans.get(parent.id))?.plan.title
    },
    [parent?.type, parent?.id],
  )
  return parent ? (value ?? '') : 'Nothing'
}
