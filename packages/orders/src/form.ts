// What an order form shows, in English and in order, for any framework to draw. A form of React and one of Vue differ only in how they draw it.

import { DURATION_NAMES, TYPE_NAMES, words } from '@traderspost/accounts/text'
import { hasLimit, hasStop, hasTrail, type OrderFields } from './rules.ts'
import { sizeText } from './text.ts'
import type { Ticket } from './ticket.ts'

/** The fields that are typed or chosen from a list. */
export type TextField = Exclude<keyof OrderFields, 'side' | 'isExtended'>

export type Option = [value: string, text: string]

export type FormField =
    /** Some values beside each other, one of them on. */
    | {
          kind: 'sides'
          name: 'side'
          label: string
          value: string
          options: Option[]
      }
    | {
          kind: 'choice'
          name: TextField
          label: string
          value: string
          options: Option[]
      }
    | {
          kind: 'number'
          name: TextField
          label: string
          value: string
          isRequired: boolean
          /** What the order makes or loses there. Null while that is not known, and undefined for a field that is no exit. */
          worth?: number | null
      }
    | { kind: 'check'; name: 'isExtended'; label: string; isOn: boolean }

/** Fields that are beside each other. */
export interface FormRow {
    /** The same for the same row, whatever is in it. */
    key: string
    fields: FormField[]
    /** Said under it, or empty. Undefined where nothing ever is. */
    note?: string
}

const SIDES: Option[] = [
    ['buy', 'Buy'],
    ['sell', 'Sell'],
]
const TRAILS: Option[] = [
    ['amount', 'Price distance'],
    ['percent', 'Percent'],
]

/** The rows of the form for what is ordered and how: only what the broker takes. */
export function formOf(ticket: Ticket): FormRow[] {
    const { fields, can, canRisk, summary, extras } = ticket
    const { type } = fields
    const number = (
        name: TextField,
        label: string,
        isRequired = true,
    ): FormField => ({
        kind: 'number',
        name,
        label,
        value: name === 'quantity' ? summary.quantity : fields[name],
        isRequired,
    })
    const choice = (
        name: TextField,
        label: string,
        options: Option[],
    ): FormField => ({
        kind: 'choice',
        name,
        label,
        value: fields[name],
        options,
    })
    const named = (values: string[], names: Record<string, string>) =>
        values.map((one): Option => [one, names[one] ?? words(one)])
    const rows: FormRow[] = [
        {
            key: 'side',
            fields: [
                {
                    kind: 'sides',
                    name: 'side',
                    label: 'Side',
                    value: fields.side,
                    options: SIDES,
                },
            ],
        },
        {
            key: 'type',
            fields: [
                choice(
                    'type',
                    'Order type',
                    named(can?.supportedOrderTypes ?? [], TYPE_NAMES),
                ),
            ],
        },
        {
            key: 'prices',
            fields: [
                ...(hasStop(type) ? [number('stop', 'Stop price')] : []),
                ...(hasLimit(type) ? [number('limit', 'Limit price')] : []),
            ],
        },
        {
            key: 'trail',
            fields: hasTrail(type)
                ? [
                      choice('trail', 'Trail by', TRAILS),
                      number('distance', 'Distance'),
                  ]
                : [],
        },
        {
            key: 'size',
            fields: [
                number('quantity', 'Quantity'),
                ...(canRisk ? [number('risk', 'Or risk at most', false)] : []),
            ],
            note: sizeText(ticket),
        },
        {
            key: 'exits',
            fields: extras.hasExits
                ? [
                      {
                          ...number('profit', 'Take profit', false),
                          worth: summary.profit,
                      } as FormField,
                      {
                          ...number('loss', 'Stop loss', false),
                          worth: summary.loss,
                      } as FormField,
                  ]
                : [],
        },
        {
            key: 'duration',
            fields: [
                choice(
                    'duration',
                    'Duration',
                    // A date to go with it is not asked for.
                    named(
                        (can?.timeInForces ?? []).filter(one => one !== 'gtd'),
                        DURATION_NAMES,
                    ),
                ),
            ],
        },
        {
            key: 'extended',
            fields: extras.hasExtended
                ? [
                      {
                          kind: 'check',
                          name: 'isExtended',
                          label: 'Also outside regular hours',
                          isOn: fields.isExtended,
                      },
                  ]
                : [],
        },
    ]

    return rows.filter(row => row.fields.length > 0)
}

/** Whether there is a form to show at all: while the broker is asked, and when it trades this. */
export const hasForm = ({ why, can }: Ticket): boolean =>
    why === 'loading' || (can?.supportedOrderTypes.length ?? 0) > 0
