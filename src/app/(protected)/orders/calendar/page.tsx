import Link from "next/link"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { workflowLabel } from "@/components/shared/status-badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { backendFetch } from "@/lib/backend"
import { cn } from "@/lib/utils"

type CalendarOrder = {
  id: string
  invoiceNumber: string
  customer: { name: string }
  workflowStatus: string
  completedDate?: string | null
}

type ListShape = { items: CalendarOrder[]; total: number }

const TZ = "Asia/Makassar"
const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]
const dayKeyFmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ })
const timeFmt = new Intl.DateTimeFormat("id-ID", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false })
const agendaDayFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
const rangeFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
const monthShortFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })
const pad = (n: number) => String(n).padStart(2, "0")

function isDone(status: string) {
  return status === "delivered" || status === "picked_up" || status === "finished"
}

/** "YYYY-MM" dari query, atau bulan berjalan (WITA). */
function parseMonth(raw: string | undefined): { year: number; month: number } {
  const m = raw?.match(/^(\d{4})-(\d{2})$/)
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return { year: Number(m[1]), month: Number(m[2]) }
  const [y, mo] = dayKeyFmt.format(new Date()).split("-")
  return { year: Number(y), month: Number(mo) }
}

function monthParam(year: number, month: number) {
  const d = new Date(Date.UTC(year, month - 1, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
}

async function fetchMonthOrders(dueFrom: string, dueTo: string): Promise<CalendarOrder[]> {
  const all: CalendarOrder[] = []
  // ponytail: max 20 pages x 200 = 4000 notas/month; add a dedicated endpoint if a month ever exceeds that
  for (let page = 1; page <= 20; page++) {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: "200",
      sort: "completed_date",
      dir: "asc",
      dueFrom,
      dueTo,
    })
    const res = await backendFetch<ListShape>(`/api/v1/orders?${params.toString()}`)
    all.push(...res.items)
    if (res.items.length === 0 || all.length >= res.total) break
  }
  return all
}

export default async function OrderCalendarPage({
  searchParams,
}: {
  searchParams?: { month?: string }
}) {
  const todayKey = dayKeyFmt.format(new Date())
  // Tanpa ?month: jendela bergulir 5 minggu mulai hari ini (WITA); dengan ?month: satu bulan penuh.
  const rolling = !searchParams?.month
  const { year, month } = parseMonth(searchParams?.month)
  const start = rolling ? new Date(`${todayKey}T00:00:00Z`) : new Date(Date.UTC(year, month - 1, 1))
  const dayCount = rolling ? 35 : new Date(Date.UTC(year, month, 0)).getUTCDate()
  const dayKeys = Array.from({ length: dayCount }, (_, i) =>
    new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10),
  )
  const leadingBlanks = (start.getUTCDay() + 6) % 7 // Senin = kolom pertama
  const heading = rolling
    ? rangeFmt.formatRange(start, new Date(`${dayKeys[dayCount - 1]}T00:00:00Z`))
    : new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(start)

  let orders: CalendarOrder[] = []
  let error: string | null = null
  try {
    orders = await fetchMonthOrders(dayKeys[0], dayKeys[dayCount - 1])
  } catch (e) {
    error = e instanceof Error ? e.message : "Gagal memuat kalender nota"
  }

  const byDay = new Map<string, CalendarOrder[]>()
  for (const order of orders) {
    if (!order.completedDate) continue
    const key = dayKeyFmt.format(new Date(order.completedDate))
    byDay.set(key, [...(byDay.get(key) ?? []), order])
  }

  const days = dayKeys.map((key) => ({ day: Number(key.slice(8)), key, orders: byDay.get(key) ?? [] }))
  const busyDays = days.filter((d) => d.orders.length > 0)

  const chipClass = (order: CalendarOrder, dayKey: string) =>
    isDone(order.workflowStatus)
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : dayKey < todayKey
        ? "border-red-200 bg-red-50 text-red-800"
        : "border-primary/20 bg-primary/5 text-foreground"

  const renderChip = (order: CalendarOrder, dayKey: string) => (
    <Link
      key={order.id}
      href={`/orders/${order.id}`}
      className={cn(
        "block rounded-md border px-1.5 py-1 text-xs leading-tight transition-colors hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        chipClass(order, dayKey),
      )}
    >
      <span className="block truncate font-medium">{order.invoiceNumber}</span>
      <span className="block truncate opacity-80">
        {order.completedDate ? `${timeFmt.format(new Date(order.completedDate))} · ` : ""}
        {order.customer.name}
      </span>
      <span className="block truncate text-[11px] font-medium opacity-90">{workflowLabel(order.workflowStatus)}</span>
    </Link>
  )

  return (
    <div>
      <PageHeader title="Kalender Nota" description="Nota yang harus selesai pada tiap tanggal." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={`/orders/calendar?month=${monthParam(year, month - 1)}`} aria-label="Bulan sebelumnya">
          <Button variant="outline" size="sm" tabIndex={-1}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h2 className="min-w-40 text-center text-lg font-semibold capitalize">{heading}</h2>
        <Link href={`/orders/calendar?month=${monthParam(year, month + 1)}`} aria-label="Bulan berikutnya">
          <Button variant="outline" size="sm" tabIndex={-1}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </Link>
        <Link href="/orders/calendar">
          <Button variant="secondary" size="sm" tabIndex={-1}>
            Hari ini
          </Button>
        </Link>
        <div className="flex w-full flex-wrap gap-3 text-xs text-muted-foreground sm:ml-auto sm:w-auto">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-primary/30 bg-primary/10" /> Proses
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-red-300 bg-red-100" /> Lewat target
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-emerald-300 bg-emerald-100" /> Selesai
          </span>
        </div>
      </div>

      {error ? (
        <Card className="mb-4 border-destructive/40 bg-destructive/5">
          <p className="text-sm font-medium text-destructive">Tidak bisa memuat kalender nota</p>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        </Card>
      ) : null}

      {/* Desktop: grid satu bulan */}
      <Card className="hidden overflow-hidden p-0 md:block">
        <div className="grid grid-cols-7 border-b text-center text-xs font-medium text-muted-foreground">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: leadingBlanks }, (_, i) => (
            <div key={`blank-${i}`} className="min-h-32 border-b border-r bg-muted/30" />
          ))}
          {days.map(({ day, key, orders: dayOrders }) => (
            <div key={key} className="flex min-h-32 min-w-0 flex-col gap-1 border-b border-r p-1.5">
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-medium",
                    key === todayKey && "bg-primary text-primary-foreground",
                  )}
                >
                  {day === 1 && rolling ? monthShortFmt.format(new Date(`${key}T00:00:00Z`)) : day}
                </span>
                {dayOrders.length > 0 ? (
                  <span className="text-[11px] text-muted-foreground">{dayOrders.length} nota</span>
                ) : null}
              </div>
              <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                {dayOrders.map((order) => renderChip(order, key))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Mobile: agenda, hanya tanggal yang ada notanya */}
      <div className="space-y-3 md:hidden">
        {busyDays.length === 0 && !error ? (
          <Card>
            <p className="text-center text-sm text-muted-foreground">Tidak ada nota {rolling ? "5 minggu ke depan" : "bulan ini"}.</p>
          </Card>
        ) : null}
        {busyDays.map(({ key, orders: dayOrders }) => (
          <Card key={key} className={cn("space-y-2", key === todayKey && "ring-2 ring-primary/40")}>
            <p className="text-sm font-semibold">
              {agendaDayFmt.format(new Date(`${key}T00:00:00Z`))}
              <span className="ml-2 text-xs font-normal text-muted-foreground">{dayOrders.length} nota</span>
            </p>
            <div className="grid gap-1.5">{dayOrders.map((order) => renderChip(order, key))}</div>
          </Card>
        ))}
      </div>
    </div>
  )
}
