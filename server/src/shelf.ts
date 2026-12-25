// What is kept in the database, and nothing else. It is read once, when the object wakes up; after that the game is
// answered from memory. The tables are those of v1.0, so either version can follow the other.
import { KEPT, type Shelf, type Entry } from "../../engine/party";

const TABLES = [
  `CREATE TABLE IF NOT EXISTS entries (id TEXT PRIMARY KEY, name TEXT NOT NULL, village TEXT NOT NULL, who TEXT NOT NULL UNIQUE, src TEXT NOT NULL,
   answers TEXT NOT NULL, token TEXT NOT NULL, req TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, helped INTEGER NOT NULL DEFAULT 0)`,
  "CREATE TABLE IF NOT EXISTS live (run TEXT PRIMARY KEY, first TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];

export class SqlShelf implements Shelf {
  private readonly sql: SqlStorage;
  constructor(private readonly storage: DurableObjectStorage, private readonly who: (name: string, village: string) => string) { this.sql = storage.sql; }

  load(): { entries: Entry[]; meta: Map<string, string> } {
    const meta = () => new Map(this.sql.exec<{ k: string; v: string }>("SELECT k, v FROM meta").toArray().map(r => [r.k, r.v]));
    let m: Map<string, string>;
    try { m = meta(); } catch { for (const t of TABLES) this.sql.exec(t); m = meta(); }   // the very first start
    const entries = this.sql.exec("SELECT id, name, village, answers, token, req, at, helped FROM entries ORDER BY rowid").toArray() as unknown as Entry[];
    return { entries, meta: m };
  }
  add(w: Entry) {
    this.sql.exec("INSERT INTO entries (id, name, village, who, src, answers, token, req, at, helped) VALUES (?,?,?,?,?,?,?,?,?,?)",
      w.id, w.name, w.village, this.who(w.name, w.village), "phone", w.answers, w.token, w.req, w.at, w.helped);
  }
  rename(list: readonly Entry[]) {
    this.storage.transactionSync(() => { for (const w of list) this.sql.exec("UPDATE entries SET name=?, village=?, who=? WHERE id=?", w.name, w.village, this.who(w.name, w.village), w.id); });
  }
  remove(id: string) { this.sql.exec("DELETE FROM entries WHERE id=?", id); }
  clear() {
    this.storage.transactionSync(() => {
      this.sql.exec("DELETE FROM entries"); this.sql.exec("DELETE FROM live"); this.sql.exec(`DELETE FROM meta WHERE k NOT IN (${KEPT.map(() => "?").join()})`, ...KEPT);
    });
  }
  set(k: string, v: string | null) {
    if (v === null) this.sql.exec("DELETE FROM meta WHERE k=?", k);
    else this.sql.exec("INSERT INTO meta VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v);
  }
}
