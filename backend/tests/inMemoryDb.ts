import { ObjectId } from 'mongodb';

type Doc = Record<string, unknown> & { _id?: ObjectId };

function matchesValue(docVal: unknown, cond: unknown): boolean {
  if (cond instanceof ObjectId) {
    return docVal instanceof ObjectId && docVal.equals(cond);
  }
  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date)) {
    const ops = cond as Record<string, unknown>;
    if ('$each' in ops) return false;
  }
  return docVal === cond;
}

function matchesFilter(doc: Doc, filter: Record<string, unknown>): boolean {
  for (const [key, value] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(value)) {
      const anyMatch = value.some((sub) => matchesFilter(doc, sub as Record<string, unknown>));
      if (!anyMatch) return false;
      continue;
    }
    if (!matchesValue(doc[key], value)) {
      return false;
    }
  }
  return true;
}

export class InMemoryCollection<T extends Doc> {
  private rows: T[] = [];

  async createIndex(): Promise<string> {
    return 'ok';
  }

  async findOne(filter: Record<string, unknown>): Promise<T | null> {
    return this.rows.find((r) => matchesFilter(r, filter)) ?? null;
  }

  find(filter: Record<string, unknown> = {}) {
    let result = this.rows.filter((r) => matchesFilter(r, filter));
    const cursor = {
      sort(spec: Record<string, 1 | -1>) {
        const [[field, dir]] = Object.entries(spec);
        result = [...result].sort((a, b) => {
          const av = a[field] instanceof Date ? (a[field] as Date).getTime() : String(a[field] ?? '');
          const bv = b[field] instanceof Date ? (b[field] as Date).getTime() : String(b[field] ?? '');
          if (av < bv) return dir === 1 ? -1 : 1;
          if (av > bv) return dir === 1 ? 1 : -1;
          return 0;
        });
        return cursor;
      },
      limit(n: number) {
        result = result.slice(0, n);
        return cursor;
      },
      async toArray(): Promise<T[]> {
        return result;
      },
    };
    return cursor;
  }

  async insertOne(doc: T): Promise<{ insertedId: ObjectId }> {
    const _id = doc._id ?? new ObjectId();
    this.rows.push({ ...doc, _id });
    return { insertedId: _id };
  }

  async updateOne(
    filter: Record<string, unknown>,
    update: {
      $set?: Record<string, unknown>;
      $push?: Record<string, unknown>;
      $pull?: Record<string, unknown>;
    },
  ): Promise<{ matchedCount: number; modifiedCount: number }> {
    const idx = this.rows.findIndex((r) => matchesFilter(r, filter));
    if (idx === -1) {
      return { matchedCount: 0, modifiedCount: 0 };
    }

    const current = { ...this.rows[idx] } as Record<string, unknown>;
    if (update.$set) {
      Object.assign(current, update.$set);
    }
    if (update.$push) {
      for (const [field, pushVal] of Object.entries(update.$push)) {
        const existing = Array.isArray(current[field]) ? [...(current[field] as unknown[])] : [];
        if (pushVal && typeof pushVal === 'object' && '$each' in pushVal) {
          existing.push(...((pushVal as { $each: unknown[] }).$each ?? []));
        } else {
          existing.push(pushVal);
        }
        current[field] = existing;
      }
    }
    if (update.$pull) {
      for (const [field, pullCond] of Object.entries(update.$pull)) {
        const existing = Array.isArray(current[field]) ? (current[field] as unknown[]) : [];
        current[field] = existing.filter(
          (item) => !(item && typeof item === 'object' && matchesFilter(item as Doc, pullCond as Doc)),
        );
      }
    }

    this.rows[idx] = current as T;
    return { matchedCount: 1, modifiedCount: 1 };
  }

  async deleteOne(filter: Record<string, unknown>): Promise<{ deletedCount: number }> {
    const idx = this.rows.findIndex((r) => matchesFilter(r, filter));
    if (idx === -1) return { deletedCount: 0 };
    this.rows.splice(idx, 1);
    return { deletedCount: 1 };
  }

  async deleteMany(filter: Record<string, unknown>): Promise<{ deletedCount: number }> {
    const before = this.rows.length;
    this.rows = this.rows.filter((r) => !matchesFilter(r, filter));
    return { deletedCount: before - this.rows.length };
  }

  clear(): void {
    this.rows = [];
  }
}

export class InMemoryDb {
  readonly databaseName = 'janasetu_test_db';
  private collections = new Map<string, InMemoryCollection<Doc>>();

  collection<T extends Doc>(name: string): InMemoryCollection<T> {
    if (!this.collections.has(name)) {
      this.collections.set(name, new InMemoryCollection<Doc>());
    }
    return this.collections.get(name) as InMemoryCollection<T>;
  }

  reset(): void {
    for (const c of this.collections.values()) {
      c.clear();
    }
  }
}
