import dns from 'node:dns';
import { Db, MongoClient, ServerApiVersion } from 'mongodb';

let client: MongoClient | null = null;
let database: Db | null = null;
let connectPromise: Promise<Db> | null = null;

export interface DatabasePingResult {
  ok: boolean;
  database: string;
  latencyMs?: number;
  error?: string;
}

/**
 * Establishes and caches a MongoDB Atlas connection for the configured database.
 */
export async function connectToDatabase(uri: string, dbName: string): Promise<Db> {
  if (database) {
    return database;
  }

  if (connectPromise) {
    return connectPromise;
  }

  connectPromise = (async () => {
    const attemptConnect = async (): Promise<Db> => {
      const nextClient = new MongoClient(uri, {
        serverApi: {
          version: ServerApiVersion.v1,
          strict: false,
          deprecationErrors: true,
        },
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      });

      try {
        await nextClient.connect();
        const db = nextClient.db(dbName);
        await db.command({ ping: 1 });
        client = nextClient;
        database = db;
        return db;
      } catch (error) {
        await nextClient.close().catch(() => undefined);
        throw error;
      }
    };

    try {
      try {
        return await attemptConnect();
      } catch (error) {
        const msg = error instanceof Error ? error.message : '';
        if (msg.includes('querySrv ECONNREFUSED')) {
          // Windows IPv6 link-local DNS (fe80::1) can refuse Node c-ares SRV lookups
          dns.setServers(['8.8.8.8', '1.1.1.1']);
          return await attemptConnect();
        }
        throw error;
      }
    } catch (error) {
      client = null;
      database = null;
      throw new Error(sanitizeMongoError(error));
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

/**
 * Returns the active MongoDB database instance.
 */
export function getDatabase(): Db {
  if (!database) {
    throw new Error('MongoDB connection has not been initialized');
  }
  return database;
}

/**
 * Allows automated tests to inject an in-memory database instance.
 */
export function setDatabaseForTesting(db: Db | null): void {
  database = db;
}

/**
 * Checks database connectivity using a lightweight ping command.
 */
export async function pingDatabase(uri: string, dbName: string): Promise<DatabasePingResult> {
  const startedAt = Date.now();
  try {
    const db = database ?? (await connectToDatabase(uri, dbName));
    await db.command({ ping: 1 });
    return {
      ok: true,
      database: db.databaseName,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    return {
      ok: false,
      database: dbName,
      error: sanitizeMongoError(error),
    };
  }
}

/**
 * Gracefully closes the active MongoDB client connection.
 */
export async function closeDatabase(): Promise<void> {
  if (!client) {
    database = null;
    return;
  }

  try {
    await client.close();
  } finally {
    client = null;
    database = null;
    connectPromise = null;
  }
}

function sanitizeMongoError(error: unknown): string {
  const raw = error instanceof Error ? error.message : 'Database connection failed';
  return raw.replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[REDACTED_URI]');
}
