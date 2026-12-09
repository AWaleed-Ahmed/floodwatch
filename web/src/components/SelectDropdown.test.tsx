import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SelectDropdown, type SelectOption } from './SelectDropdown'

const OPTIONS: SelectOption[] = [
  { value: 'RESCUE', label: 'Rescue' },
  { value: 'MEDICAL', label: 'Medical help' },
  { value: 'SHELTER', label: 'Shelter' },
]

const GROUPED_OPTIONS: SelectOption[] = [
  { value: 'g-9', label: 'G-9', group: 'Islamabad' },
  { value: 'f-10', label: 'F-10', group: 'Islamabad' },
  { value: 'town-i', label: 'Town I', group: 'Peshawar' },
]

describe('SelectDropdown', () => {
  it('renders placeholder and supports click and keyboard selection and Escape', () => {
    const onChange = vi.fn()
    render(
      <SelectDropdown
        label="Category"
        placeholder="Choose one"
        options={OPTIONS}
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('combobox', { name: 'Category' })
    expect(trigger.textContent).toBe('Choose one')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const listbox = screen.getByRole('listbox', { name: 'Category' })
    expect(within(listbox).getAllByRole('option')).toHaveLength(3)

    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'Enter' })

    expect(onChange).toHaveBeenCalledWith('MEDICAL')
    expect(trigger.textContent).toBe('Medical help')
  })

  it('filters grouped options when searchable and shows empty message', () => {
    const onChange = vi.fn()
    render(
      <SelectDropdown
        label="Area"
        searchable
        options={GROUPED_OPTIONS}
        value="g-9"
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('combobox', { name: 'Area' })
    fireEvent.click(trigger)

    const listbox = screen.getByRole('listbox', { name: 'Area' })
    expect(within(listbox).getByText('Islamabad')).toBeTruthy()
    expect(within(listbox).getByText('Peshawar')).toBeTruthy()

    const search = screen.getByRole('searchbox', { name: 'Search…' })
    fireEvent.change(search, { target: { value: 'town' } })
    expect(within(listbox).getAllByRole('option').map((o) => o.textContent)).toEqual(['Town I'])

    fireEvent.change(search, { target: { value: 'zzz' } })
    expect(within(listbox).getByRole('status').textContent).toBe('No matching options')

    fireEvent.change(search, { target: { value: 'f10' } })
    fireEvent.click(within(listbox).getByRole('option', { name: 'F-10' }))
    expect(onChange).toHaveBeenCalledWith('f-10')
  })

  it('submits selected value in native FormData and resets to defaultValue on form.reset()', () => {
    let submitted: string | null = null
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submitted = String(new FormData(event.currentTarget).get('need') ?? '')
        }}
      >
        <SelectDropdown
          label="Need"
          name="need"
          defaultValue="RESCUE"
          options={OPTIONS}
        />
        <button type="submit">Send</button>
        <button type="reset">Reset</button>
      </form>,
    )

    const trigger = screen.getByRole('combobox', { name: 'Need' })
    expect(trigger.textContent).toBe('Rescue')

    fireEvent.click(trigger)
    fireEvent.click(within(screen.getByRole('listbox', { name: 'Need' })).getByRole('option', { name: 'Shelter' }))
    expect(trigger.textContent).toBe('Shelter')

    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(submitted).toBe('SHELTER')

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(trigger.textContent).toBe('Rescue')
  })
})
