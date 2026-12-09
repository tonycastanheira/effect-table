import { describe, expect, test } from "vitest"
import { Pagination } from "../src/index.ts"

const rows = Array.from({ length: 95 }, (_, index) => index + 1)

describe("Pagination.info", () => {
  test("describes a page in the middle", () => {
    expect(Pagination.info({ pagination: { pageIndex: 1, pageSize: 10 }, rowCount: 95 })).toEqual({
      pageIndex: 1,
      pageCount: 10,
      from: 11,
      to: 20,
      rowCount: 95,
      hasPrevious: true,
      hasNext: true
    })
  })

  test("the last page can be short", () => {
    const last = Pagination.info({ pagination: { pageIndex: 9, pageSize: 10 }, rowCount: 95 })
    expect([last.from, last.to, last.hasNext]).toEqual([91, 95, false])
  })

  test("an empty table has one empty page", () => {
    expect(Pagination.info({ pagination: { pageIndex: 0, pageSize: 10 }, rowCount: 0 })).toEqual({
      pageIndex: 0,
      pageCount: 1,
      from: 0,
      to: 0,
      rowCount: 0,
      hasPrevious: false,
      hasNext: false
    })
  })

  test("a page index past the end is brought back to the last page", () => {
    // On page 15 of 20, then a filter leaves only 12 rows: two pages.
    const info = Pagination.info({ pagination: { pageIndex: 14, pageSize: 10 }, rowCount: 12 })
    expect([info.pageIndex, info.pageCount, info.from, info.to]).toEqual([1, 2, 11, 12])
  })
})

describe("Pagination.paginate", () => {
  test("returns the rows of the page", () => {
    expect(Pagination.paginate({ rows, pagination: { pageIndex: 1, pageSize: 10 } }))
      .toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
  })

  test("returns the short last page", () => {
    expect(Pagination.paginate({ rows, pagination: { pageIndex: 9, pageSize: 10 } })).toEqual([91, 92, 93, 94, 95])
  })

  test("shows the last page, not nothing, for a page index past the end", () => {
    expect(Pagination.paginate({ rows, pagination: { pageIndex: 40, pageSize: 10 } })).toEqual([91, 92, 93, 94, 95])
  })

  test("returns no rows for an empty table", () => {
    expect(Pagination.paginate({ rows: [], pagination: { pageIndex: 0, pageSize: 10 } })).toEqual([])
  })
})

describe("moving between pages", () => {
  const pagination = { pageIndex: 3, pageSize: 10 }

  test("next and previous move one page", () => {
    expect(Pagination.next({ pagination, rowCount: 95 }).pageIndex).toBe(4)
    expect(Pagination.previous({ pagination, rowCount: 95 }).pageIndex).toBe(2)
  })

  test("next stays on the last page and previous on the first", () => {
    expect(Pagination.next({ pagination: { pageIndex: 9, pageSize: 10 }, rowCount: 95 }).pageIndex).toBe(9)
    expect(Pagination.previous({ pagination: { pageIndex: 0, pageSize: 10 }, rowCount: 95 }).pageIndex).toBe(0)
  })

  test("goTo brings a page outside the table back to the nearest one", () => {
    expect(Pagination.goTo({ pagination, rowCount: 95, pageIndex: 99 }).pageIndex).toBe(9)
    expect(Pagination.goTo({ pagination, rowCount: 95, pageIndex: -3 }).pageIndex).toBe(0)
  })

  test("previous from a page index past the end goes to the page before the last", () => {
    expect(Pagination.previous({ pagination: { pageIndex: 40, pageSize: 10 }, rowCount: 95 }).pageIndex).toBe(8)
  })
})

describe("Pagination.setPageSize", () => {
  test("keeps the first row of the page on the page shown", () => {
    // Row 31 is first on page 3 of size 10. With pages of 25 it is on page 1.
    expect(Pagination.setPageSize({ pagination: { pageIndex: 3, pageSize: 10 }, rowCount: 95, pageSize: 25 }))
      .toEqual({ pageIndex: 1, pageSize: 25 })
  })

  test("a page size below 1 becomes 1", () => {
    expect(Pagination.setPageSize({ pagination: { pageIndex: 0, pageSize: 10 }, rowCount: 95, pageSize: 0 }).pageSize)
      .toBe(1)
  })
})
