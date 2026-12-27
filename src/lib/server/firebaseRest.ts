import { createSign } from 'node:crypto';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES =
  'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging';

interface ServiceAccountConfig {
  email: string;
  privateKey: string;
  projectId: string;
}

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  nullValue?: null;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

interface FirestoreDocumentResponse {
  name: string;
  fields?: Record<string, FirestoreValue>;
}

export interface FirestoreRecord {
  id: string;
  data: Record<string, unknown>;
}

export type FirestoreQueryOperator =
  | 'EQUAL'
  | 'NOT_EQUAL'
  | 'LESS_THAN'
  | 'LESS_THAN_OR_EQUAL'
  | 'GREATER_THAN'
  | 'GREATER_THAN_OR_EQUAL';

export interface FirestoreQueryOptions {
  where?: {
    field: string;
    operator: FirestoreQueryOperator;
    value: string | number | boolean;
  };
  orderBy?: {
    field: string;
    direction?: 'ASCENDING' | 'DESCENDING';
  };
  limit?: number;
}

interface RunQueryResponseRow {
  document?: FirestoreDocumentResponse;
}

const tokenCache: { accessToken: string; expiresAt: number } = {
  accessToken: '',
  expiresAt: 0,
};

/**
 * Returns the Firebase project ID used by server-side REST calls.
 *
 * @returns Project ID
 */
export function getFirebaseProjectId(): string {
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) {
    throw new Error('Missing FIREBASE_PROJECT_ID / NEXT_PUBLIC_FIREBASE_PROJECT_ID');
  }
  return projectId;
}

function getServiceAccountConfig(): ServiceAccountConfig {
  const email = process.env.FIREBASE_SERVICE_ACCOUNT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const projectId = getFirebaseProjectId();

  if (!email || !rawPrivateKey) {
    throw new Error(
      'Missing Firebase service account env vars (FIREBASE_SERVICE_ACCOUNT_EMAIL / FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)'
    );
  }

  let normalizedPrivateKey = rawPrivateKey.trim();
  if (
    (normalizedPrivateKey.startsWith('"') && normalizedPrivateKey.endsWith('"')) ||
    (normalizedPrivateKey.startsWith("'") && normalizedPrivateKey.endsWith("'"))
  ) {
    normalizedPrivateKey = normalizedPrivateKey.slice(1, -1);
  }

  return {
    email,
    privateKey: normalizedPrivateKey.replace(/\\n/g, '\n').trim(),
    projectId,
  };
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

/**
 * Returns a cached OAuth access token for Firestore and FCM REST APIs.
 *
 * @returns OAuth access token
 */
export async function getGoogleAccessToken(): Promise<string> {
  if (tokenCache.accessToken && tokenCache.expiresAt > Date.now() + 60000) {
    return tokenCache.accessToken;
  }

  const config = getServiceAccountConfig();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const jwtHeader = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const jwtClaims = base64UrlEncode(
    JSON.stringify({
      iss: config.email,
      scope: SCOPES,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    })
  );

  const signer = createSign('RSA-SHA256');
  signer.update(`${jwtHeader}.${jwtClaims}`);
  signer.end();
  const signature = signer.sign(config.privateKey).toString('base64url');
  const assertion = `${jwtHeader}.${jwtClaims}.${signature}`;

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Google OAuth token request failed (${response.status}): ${errorText.slice(0, 200)}`
    );
  }

  const payload: TokenResponse = await response.json();
  if (!payload.access_token) {
    throw new Error('Google OAuth response did not include an access token');
  }

  tokenCache.accessToken = payload.access_token;
  tokenCache.expiresAt = Date.now() + (payload.expires_in || 3600) * 1000;
  return payload.access_token;
}

function getFirestoreDocumentsUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${getFirebaseProjectId()}/databases/(default)/documents`;
}

function decodeValue(value: FirestoreValue | undefined): unknown {
  if (!value) return null;
  if ('stringValue' in value) return value.stringValue ?? '';
  if ('integerValue' in value) return Number(value.integerValue || 0);
  if ('doubleValue' in value) return Number(value.doubleValue || 0);
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue || '';
  if ('arrayValue' in value) {
    return (value.arrayValue?.values || []).map((item) => decodeValue(item));
  }
  if ('mapValue' in value) {
    return decodeFields(value.mapValue?.fields);
  }
  return null;
}

function decodeFields(fields: Record<string, FirestoreValue> | undefined): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (!fields) return result;
  Object.entries(fields).forEach(([key, value]) => {
    result[key] = decodeValue(value);
  });
  return result;
}

function encodeValue(value: unknown): FirestoreValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((item) => encodeValue(item)) } };
  }
  if (typeof value === 'object') {
    return {
      mapValue: { fields: encodeFields(value as Record<string, unknown>) },
    };
  }
  return { nullValue: null };
}

function encodeFields(fields: Record<string, unknown>): Record<string, FirestoreValue> {
  const result: Record<string, FirestoreValue> = {};
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined) return;
    result[key] = encodeValue(value);
  });
  return result;
}

function extractDocumentId(documentName: string): string {
  const rawId = documentName.split('/').pop() || '';
  try {
    return decodeURIComponent(rawId);
  } catch {
    return rawId;
  }
}

function toRecord(document: FirestoreDocumentResponse): FirestoreRecord {
  return {
    id: extractDocumentId(document.name),
    data: decodeFields(document.fields),
  };
}

async function getAuthorizedHeaders(): Promise<Record<string, string>> {
  const accessToken = await getGoogleAccessToken();
  return {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Reads one Firestore document using the REST API.
 *
 * @param collectionName - Collection name
 * @param documentId - Document ID
 * @returns Decoded document or null when it does not exist
 */
export async function getDocument(
  collectionName: string,
  documentId: string
): Promise<FirestoreRecord | null> {
  const url = `${getFirestoreDocumentsUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(documentId)}`;
  const headers = await getAuthorizedHeaders();
  const response = await fetch(url, { headers, cache: 'no-store' });

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Firestore getDocument failed (${response.status})`);
  }

  const document: FirestoreDocumentResponse = await response.json();
  return toRecord(document);
}

/**
 * Lists every document in a collection (paginated in batches of 300).
 *
 * @param collectionName - Collection name
 * @returns Collection records
 */
export async function listCollection(collectionName: string): Promise<FirestoreRecord[]> {
  const records: FirestoreRecord[] = [];
  let pageToken = '';

  for (let page = 0; page < 20; page += 1) {
    const params = new URLSearchParams({ pageSize: '300' });
    if (pageToken) params.set('pageToken', pageToken);
    const url = `${getFirestoreDocumentsUrl()}/${encodeURIComponent(collectionName)}?${params.toString()}`;
    const headers = await getAuthorizedHeaders();
    const response = await fetch(url, { headers, cache: 'no-store' });

    if (response.status === 404) return records;
    if (!response.ok) {
      throw new Error(`Firestore listCollection failed (${response.status})`);
    }

    const payload: {
      documents?: FirestoreDocumentResponse[];
      nextPageToken?: string;
    } = await response.json();
    (payload.documents || []).forEach((document) => {
      records.push(toRecord(document));
    });
    if (!payload.nextPageToken) break;
    pageToken = payload.nextPageToken;
  }

  return records;
}

/**
 * Runs a structured Firestore query via REST.
 *
 * @param collectionName - Collection name
 * @param options - Optional where/orderBy/limit
 * @returns Matching documents
 */
export async function queryCollection(
  collectionName: string,
  options: FirestoreQueryOptions = {}
): Promise<FirestoreRecord[]> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collectionName }],
  };

  if (options.where) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: options.where.field },
        op: options.where.operator,
        value: encodeValue(options.where.value),
      },
    };
  }
  if (options.orderBy) {
    structuredQuery.orderBy = [
      {
        field: { fieldPath: options.orderBy.field },
        direction: options.orderBy.direction || 'ASCENDING',
      },
    ];
  }
  if (options.limit) structuredQuery.limit = options.limit;

  const url = `${getFirestoreDocumentsUrl()}:runQuery`;
  const headers = await getAuthorizedHeaders();
  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Firestore queryCollection failed (${response.status})`);
  }

  const rows: RunQueryResponseRow[] = await response.json();
  return rows
    .filter((row): row is RunQueryResponseRow & { document: FirestoreDocumentResponse } =>
      Boolean(row.document)
    )
    .map((row) => toRecord(row.document));
}

/**
 * Patches specific fields of a Firestore document (creates it when missing).
 *
 * @param collectionName - Collection name
 * @param documentId - Document ID
 * @param fields - Field values to write
 * @param fieldPaths - Optional explicit update mask paths
 */
export async function patchDocument(
  collectionName: string,
  documentId: string,
  fields: Record<string, unknown>,
  fieldPaths?: string[]
): Promise<void> {
  const paths = fieldPaths && fieldPaths.length > 0 ? fieldPaths : Object.keys(fields);
  if (paths.length === 0) return;

  const params = new URLSearchParams();
  paths.forEach((path) => params.append('updateMask.fieldPaths', path));
  const url = `${getFirestoreDocumentsUrl()}/${encodeURIComponent(collectionName)}/${encodeURIComponent(documentId)}?${params.toString()}`;
  const headers = await getAuthorizedHeaders();
  const response = await fetch(url, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: encodeFields(fields) }),
    cache: 'no-store',
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Firestore patchDocument failed (${response.status}): ${errorText.slice(0, 200)}`
    );
  }
}
