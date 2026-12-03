/**
 * A small GTFS-Realtime protobuf decoder: it reads only the fields the pipeline uses
 * and skips everything else. It is faster and lighter than a general protobuf library,
 * which matters because a Worker gets a few milliseconds of CPU per run.
 *
 * Field numbers follow gtfs-realtime.proto:
 *   FeedMessage { 1 header, 2 entity[] }
 *   FeedHeader  { 3 timestamp }
 *   FeedEntity  { 1 id, 3 trip_update, 4 vehicle }
 *   TripUpdate  { 1 trip, 2 stop_time_update[], 3 vehicle, 4 timestamp, 5 delay }
 *   TripDescriptor { 1 trip_id, 2 start_time, 3 start_date, 4 schedule_relationship, 5 route_id, 6 direction_id }
 *   StopTimeUpdate { 1 stop_sequence, 2 arrival, 3 departure, 4 stop_id, 5 schedule_relationship }
 *   StopTimeEvent  { 1 delay, 2 time }
 *   VehiclePosition { 1 trip, 2 position, 5 timestamp, 8 vehicle }
 *   Position { 1 latitude (float), 2 longitude (float), 3 bearing (float), 5 speed (float) }
 *   VehicleDescriptor { 1 id }
 */

const td = new TextDecoder()

class Reader {
  pos: number
  buf: Uint8Array
  end: number
  constructor(buf: Uint8Array, start = 0, end = buf.length) {
    this.buf = buf
    this.pos = start
    this.end = end
  }
  done() {
    return this.pos >= this.end
  }
  /** Reads a varint and returns its low 32 bits as a signed int (int32 semantics). */
  varint32(): number {
    let result = 0
    let shift = 0
    let b: number
    do {
      b = this.buf[this.pos++]
      if (shift < 32) result |= (b & 0x7f) << shift
      shift += 7
    } while (b & 0x80)
    return result | 0
  }
  /** Reads a varint as an unsigned number (safe up to 2^53). */
  varint(): number {
    let result = 0
    let mul = 1
    let b: number
    do {
      b = this.buf[this.pos++]
      result += (b & 0x7f) * mul
      mul *= 128
    } while (b & 0x80)
    return result
  }
  float(): number {
    const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.pos, 4).getFloat32(0, true)
    this.pos += 4
    return v
  }
  bytes(): [number, number] {
    const len = this.varint()
    const s = this.pos
    this.pos += len
    return [s, this.pos]
  }
  string(): string {
    const [s, e] = this.bytes()
    return td.decode(this.buf.subarray(s, e))
  }
  skip(wire: number) {
    if (wire === 0) this.varint()
    else if (wire === 1) this.pos += 8
    else if (wire === 2) {
      const len = this.varint()
      this.pos += len
    }
    else if (wire === 5) this.pos += 4
    else throw new Error(`unsupported wire type ${wire}`)
  }
}

export interface Trip {
  tripId: string
  routeId: string
  startDate: string
  /** 0 scheduled, 1 added, 2 unscheduled, 3 canceled */
  rel: number
}

function readTrip(r: Reader, end: number): Trip {
  const t: Trip = { tripId: '', routeId: '', startDate: '', rel: 0 }
  const sub = new Reader(r.buf, r.pos, end)
  while (!sub.done()) {
    const tag = sub.varint()
    const f = tag >>> 3
    const w = tag & 7
    if (f === 1 && w === 2) t.tripId = sub.string()
    else if (f === 5 && w === 2) t.routeId = sub.string()
    else if (f === 3 && w === 2) t.startDate = sub.string()
    else if (f === 4 && w === 0) t.rel = sub.varint()
    else sub.skip(w)
  }
  r.pos = end
  return t
}

function readStopEventDelay(r: Reader, end: number): number | null {
  let delay: number | null = null
  const sub = new Reader(r.buf, r.pos, end)
  while (!sub.done()) {
    const tag = sub.varint()
    const f = tag >>> 3
    const w = tag & 7
    if (f === 1 && w === 0) delay = sub.varint32()
    else sub.skip(w)
  }
  r.pos = end
  return delay
}

export interface FeedHeader {
  timestamp: number
}

export interface TripUpdateRow {
  entityId: string
  trip: Trip
  /** delay in seconds at the next stop the feed reports, or null */
  delay: number | null
  stops: number
}

export interface VehicleRow {
  entityId: string
  vehicleId: string
  trip: Trip | null
  lat: number
  lon: number
  bearing: number | null
  timestamp: number
}

function headerOf(r: Reader, end: number): FeedHeader {
  const h: FeedHeader = { timestamp: 0 }
  const sub = new Reader(r.buf, r.pos, end)
  while (!sub.done()) {
    const tag = sub.varint()
    const f = tag >>> 3
    const w = tag & 7
    if (f === 3 && w === 0) h.timestamp = sub.varint()
    else sub.skip(w)
  }
  r.pos = end
  return h
}

/** Calls onEntity with [start, end) of each FeedEntity, returns the header. */
function walkFeed(buf: Uint8Array, onEntity: (r: Reader, start: number, end: number) => void): FeedHeader {
  const r = new Reader(buf)
  let header: FeedHeader = { timestamp: 0 }
  while (!r.done()) {
    const tag = r.varint()
    const f = tag >>> 3
    const w = tag & 7
    if (f === 1 && w === 2) {
      const len = r.varint()
      header = headerOf(r, r.pos + len)
    } else if (f === 2 && w === 2) {
      const len = r.varint()
      const start = r.pos
      onEntity(r, start, start + len)
      r.pos = start + len
    } else r.skip(w)
  }
  return header
}

export function decodeTripUpdates(buf: Uint8Array): { header: FeedHeader; rows: TripUpdateRow[] } {
  const rows: TripUpdateRow[] = []
  const header = walkFeed(buf, (r, start, end) => {
    const e = new Reader(r.buf, start, end)
    let entityId = ''
    let row: TripUpdateRow | null = null
    while (!e.done()) {
      const tag = e.varint()
      const f = tag >>> 3
      const w = tag & 7
      if (f === 1 && w === 2) entityId = e.string()
      else if (f === 3 && w === 2) {
        const len = e.varint()
        const tuEnd = e.pos + len
        row = { entityId: '', trip: { tripId: '', routeId: '', startDate: '', rel: 0 }, delay: null, stops: 0 }
        let tripDelay: number | null = null
        while (e.pos < tuEnd) {
          const t2 = e.varint()
          const f2 = t2 >>> 3
          const w2 = t2 & 7
          if (f2 === 1 && w2 === 2) {
            const l = e.varint()
            row.trip = readTrip(e, e.pos + l)
          } else if (f2 === 2 && w2 === 2) {
            const l = e.varint()
            const stEnd = e.pos + l
            row.stops++
            // only the first stop_time_update matters: it is the next stop
            if (row.stops === 1) {
              let arr: number | null = null
              let dep: number | null = null
              while (e.pos < stEnd) {
                const t3 = e.varint()
                const f3 = t3 >>> 3
                const w3 = t3 & 7
                if ((f3 === 2 || f3 === 3) && w3 === 2) {
                  const l3 = e.varint()
                  const d = readStopEventDelay(e, e.pos + l3)
                  if (f3 === 2) arr = d
                  else dep = d
                } else e.skip(w3)
              }
              row.delay = arr ?? dep
            }
            e.pos = stEnd
          } else if (f2 === 5 && w2 === 0) tripDelay = e.varint32()
          else e.skip(w2)
        }
        if (row.delay === null) row.delay = tripDelay
        e.pos = tuEnd
      } else e.skip(w)
    }
    if (row) {
      row.entityId = entityId
      rows.push(row)
    }
  })
  return { header, rows }
}

export function decodeVehicles(buf: Uint8Array): { header: FeedHeader; rows: VehicleRow[] } {
  const rows: VehicleRow[] = []
  const header = walkFeed(buf, (r, start, end) => {
    const e = new Reader(r.buf, start, end)
    let entityId = ''
    let row: VehicleRow | null = null
    while (!e.done()) {
      const tag = e.varint()
      const f = tag >>> 3
      const w = tag & 7
      if (f === 1 && w === 2) entityId = e.string()
      else if (f === 4 && w === 2) {
        const len = e.varint()
        const vEnd = e.pos + len
        row = { entityId: '', vehicleId: '', trip: null, lat: NaN, lon: NaN, bearing: null, timestamp: 0 }
        while (e.pos < vEnd) {
          const t2 = e.varint()
          const f2 = t2 >>> 3
          const w2 = t2 & 7
          if (f2 === 1 && w2 === 2) {
            const l = e.varint()
            row.trip = readTrip(e, e.pos + l)
          } else if (f2 === 2 && w2 === 2) {
            const l = e.varint()
            const pEnd = e.pos + l
            while (e.pos < pEnd) {
              const t3 = e.varint()
              const f3 = t3 >>> 3
              const w3 = t3 & 7
              if (f3 === 1 && w3 === 5) row.lat = e.float()
              else if (f3 === 2 && w3 === 5) row.lon = e.float()
              else if (f3 === 3 && w3 === 5) row.bearing = e.float()
              else e.skip(w3)
            }
          } else if (f2 === 5 && w2 === 0) row.timestamp = e.varint()
          else if (f2 === 8 && w2 === 2) {
            const l = e.varint()
            const vdEnd = e.pos + l
            while (e.pos < vdEnd) {
              const t3 = e.varint()
              if (t3 >>> 3 === 1 && (t3 & 7) === 2) row.vehicleId = e.string()
              else e.skip(t3 & 7)
            }
          } else e.skip(w2)
        }
        e.pos = vEnd
      } else e.skip(w)
    }
    if (row) {
      row.entityId = entityId
      rows.push(row)
    }
  })
  return { header, rows }
}

/**
 * "1_39A_c_a" -> "39A". Route ids in the TFI feed carry the public route name as their second part.
 * Seen in the wild: "1 13 c a#1" (spaces instead of underscores) and rail ids like "BRAY-HOWTH-O",
 * which have no separator and are kept whole.
 */
export function routeName(routeId: string): string {
  const parts = routeId.replace(/#.*$/, '').split(/[_ ]/)
  return parts.length > 1 && parts[1] ? parts[1] : routeId
}

/** True for ids in the usual "agency_route_variant" shape. */
export const standardRouteId = (routeId: string) => /^[^_\s]+_[^_\s]+/.test(routeId)
