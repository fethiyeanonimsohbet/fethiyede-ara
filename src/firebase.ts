import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

export const FIRESTORE_DATABASE_ID = '(default)';
export const EXPECTED_PROJECT_ID = 'fethiyede-ara';
export const EXPECTED_STORAGE_BUCKET = 'fethiyede-ara.firebasestorage.app';

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Explicitly connect to the existing "(default)" database in fethiyede-ara (europe-west3)
export const db = getFirestore(app, FIRESTORE_DATABASE_ID);
const resolvedStorageBucket = firebaseConfig.storageBucket || EXPECTED_STORAGE_BUCKET;
export const storage = getStorage(app, `gs://${resolvedStorageBucket}`);
storage.maxUploadRetryTime = 8000;
storage.maxOperationRetryTime = 8000;

export const firebaseDiagnostics = {
  projectId: firebaseConfig.projectId,
  databaseId: FIRESTORE_DATABASE_ID,
  storageBucket: resolvedStorageBucket,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<'connected' | 'offline'> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return 'connected';
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore connection failed: the client is offline. Check Firebase configuration.');
      return 'offline';
    }
    // Permission-denied or not-found still confirms live reachability to (default)
    return 'connected';
  }
}

void testConnection();
