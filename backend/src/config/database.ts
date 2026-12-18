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

type MongoFailureCategory =
  | 'dns'
  | 'tls_handshake'
  | 'authentication'
  | 'timeout'
  | 'server_selection';

function extractSafeClusterHost(uri: string): string {
  try {
    const parsed = new URL(uri.replace(/^mongodb\+srv:\/\//i, 'https://').replace(/^mongodb:\/\//i, 'http://'));
    return parsed.hostname || 'unknown-host';
  } catch {
    return 'unknown-host';
  }
}

function classifyMongoFailure(message: string): MongoFailureCategory {
  const lower = message.toLowerCase();
  if (lower.includes('querysrv') || lower.includes('enotfound') || lower.includes('ebadname')) {
    return 'dns';
  }
  if (lower.includes('tlsv1 alert internal') || lower.includes('ssl') || lower.includes('tls')) {
    return 'tls_handshake';
  }
  if (lower.includes('auth') || lower.includes('bad auth') || lower.includes('authentication failed')) {
    return 'authentication';
  }
  if (lower.includes('timed out') || lower.includes('etimedout')) {
    return 'timeout';
  }
  return 'server_selection';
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
    const safeHost = extractSafeClusterHost(uri);
    const isSrv = uri.startsWith('mongodb+srv://');

    if (isSrv) {
      try {
        const records = await dns.promises.resolveSrv(`_mongodb._tcp.${safeHost}`);
        console.log(`[MongoDB] DNS SRV resolved ${records.length} host(s) for ${safeHost}`);
      } catch (srvErr) {
        const srvMsg = sanitizeMongoError(srvErr);
        console.warn(`[MongoDB] DNS SRV lookup warning for ${safeHost} (category=dns): ${srvMsg}`);
      }
    }

    const attemptConnect = async (): Promise<Db> => {
      console.log(`[MongoDB] Connecting to ${safeHost} (db=${dbName})...`);
      const nextClient = new MongoClient(uri, {
        serverApi: {
          version: ServerApiVersion.v1,
          strict: false,
          deprecationErrors: true,
        },
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      });

      try {
        await nextClient.connect();
        const db = nextClient.db(dbName);
        await db.command({ ping: 1 });
        client = nextClient;
        database = db;
        console.log(`[MongoDB] Connected and ping succeeded for ${safeHost} (db=${dbName})`);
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
      const sanitized = sanitizeMongoError(error);
      const category = classifyMongoFailure(sanitized);
      console.error(`[MongoDB] Connection failed at stage=connect category=${category} host=${safeHost}: ${sanitized}`);
      if (category === 'tls_handshake' && sanitized.toLowerCase().includes('tlsv1 alert internal')) {
        console.error(
          '[MongoDB] Diagnosis: Atlas rejected TLS handshake (SSL alert 80). Verify MongoDB Atlas Network Access IP allowlist permits this server outbound IP and cluster is active.',
        );
      }
      throw new Error(sanitized);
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
