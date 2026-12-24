import { DurableObject } from "cloudflare:workers";
import { clientMessageSchema, type CityEvent, type ServerMessage } from "@kad/shared/city";
import type { Env } from "./env";

type Seat = { id: string; x: number; z: number; afloat: boolean; window: number; count: number };
const KEEP = 1000, MAX_SOCKETS = 1000, MAX_BOATS = 60, BOAT_EVERY_MS = 400, MESSAGES_PER_10S = 60;

/** One district. Keeps recent events so a browser can catch up, and passes on where the paper boats are. */
export class DistrictRoom extends DurableObject<Env> {
  private lastBoats = 0; private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec("CREATE TABLE IF NOT EXISTS event (seq INTEGER PRIMARY KEY, payload TEXT NOT NULL)");
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  /** Repeats are ignored by the primary key, so the sender may retry safely. */
  async publish(events: CityEvent[]): Promise<void> {
    const fresh = events.filter((e) => this.ctx.storage.sql.exec("INSERT OR IGNORE INTO event (seq, payload) VALUES (?, ?) RETURNING seq", e.seq, JSON.stringify(e)).toArray().length > 0);
    this.ctx.storage.sql.exec("DELETE FROM event WHERE seq <= (SELECT max(seq) FROM event) - ?", KEEP);
    if (fresh.length) this.tell({ type: "events", events: fresh, latest: this.latest() });
  }
  private latest(): number { return (this.ctx.storage.sql.exec("SELECT max(seq) AS n FROM event").one().n as number | null) ?? 0; }

  override async fetch(): Promise<Response> {
    if (this.ctx.getWebSockets().length >= MAX_SOCKETS) return new Response("Full", { status: 503 });
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), x: 0, z: 0, afloat: false, window: 0, count: 0 } satisfies Seat);
    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== "string" || raw.length > 512) return ws.close(1009, "Too large");
    const seat = ws.deserializeAttachment() as Seat, now = Date.now(), window = Math.floor(now / 10_000);
    if (seat.window !== window) { seat.window = window; seat.count = 0; }
    if (++seat.count > MESSAGES_PER_10S) return ws.close(1008, "Too many messages");
    let data: unknown; try { data = JSON.parse(raw); } catch { return ws.close(1007, "Not JSON"); }
    const m = clientMessageSchema.safeParse(data);
    if (!m.success) return ws.close(1008, "Unknown message");
    if (m.data.type === "boat") { seat.x = m.data.x; seat.z = m.data.z; seat.afloat = true; ws.serializeAttachment(seat); this.boatsSoon(); return; }
    ws.serializeAttachment(seat);
    this.send(ws, { type: "welcome", you: seat.id });
    const after = m.data.after, latest = this.latest(), first = this.ctx.storage.sql.exec("SELECT min(seq) AS n FROM event").one().n as number | null;
    // Events older than the kept ones can only be learned from a fresh page of lanterns.
    if (first !== null && after < first - 1) return this.send(ws, { type: "reload" });
    const missed = this.ctx.storage.sql.exec("SELECT payload FROM event WHERE seq > ? ORDER BY seq", after).toArray().map((r) => JSON.parse(r.payload as string) as CityEvent);
    this.send(ws, { type: "events", events: missed, latest });
    this.boatsSoon();
  }
  override async webSocketClose(ws: WebSocket, code: number) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* already closed */ } this.boatsSoon(); }
  override async webSocketError() { this.boatsSoon(); }

  private send(ws: WebSocket, m: ServerMessage) { try { ws.send(JSON.stringify(m)); } catch { /* it is closing */ } }
  private tell(m: ServerMessage) { const text = JSON.stringify(m); for (const ws of this.ctx.getWebSockets()) try { ws.send(text); } catch { /* it is closing */ } }
  /** At most one update of the boats every 400 ms, however many people move. Nothing is stored. */
  private boatsSoon() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null; this.lastBoats = Date.now();
      const open = this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN), seats = open.map((w) => w.deserializeAttachment() as Seat);
      const boats = seats.filter((s) => s.afloat).slice(-MAX_BOATS).map((s): [string, number, number] => [s.id, +s.x.toFixed(3), +s.z.toFixed(3)]);
      const text = JSON.stringify({ type: "boats", boats, count: open.length } satisfies ServerMessage);
      for (const w of open) try { w.send(text); } catch { /* it is closing */ }
    }, Math.max(20, BOAT_EVERY_MS - (Date.now() - this.lastBoats)));
  }
}
