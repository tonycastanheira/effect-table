import { Schema } from "effect"

export const Invoice = Schema.Struct({
  id: Schema.String,
  customer: Schema.String,
  status: Schema.Literals(["Draft", "Sent", "Paid", "Overdue"]),
  amount: Schema.Number,
  issuedAt: Schema.Date
})

export type Invoice = typeof Invoice.Type

/** The names the invoices' customers are picked from. */
export const customerNames = [
  "Ada Lovelace",
  "Grace Hopper",
  "Linus Torvalds",
  "Margaret Hamilton",
  "Alan Turing",
  "Barbara Liskov",
  "Donald Knuth",
  "Katherine Johnson",
  "Dennis Ritchie",
  "Frances Allen",
  "Edsger Dijkstra",
  "Radia Perlman"
]

const statuses = Invoice.fields.status.literals

// The same invoices on every load, so the demo can be described in words.
export const makeInvoices = (count: number): ReadonlyArray<Invoice> => Array.from({ length: count }, (_, index) => ({
  id: `INV-${String(index + 1).padStart(4, "0")}`,
  customer: customerNames[(index * 7) % customerNames.length]!,
  status: statuses[(index * 5 + Math.floor(index / 7)) % statuses.length]!,
  amount: ((index * 7919) % 90000) / 100 + 20,
  // Local midnight, counted in days from 1 January 2026.
  issuedAt: new Date(2026, 0, 1 + ((index * 37) % 330))
}))

export const invoices = makeInvoices(500)
