import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyCb4u04dxhKGvMyMVNQ3rqJsw7Hg9ZFILs',
  authDomain: 'kalyan-home-cleaning-services.firebaseapp.com',
  projectId: 'kalyan-home-cleaning-services',
  storageBucket: 'kalyan-home-cleaning-services.firebasestorage.app',
  messagingSenderId: '190933174657',
  appId: '1:190933174657:web:a405eef6bcf750bc4e8080',
  measurementId: 'G-7H2LWF6JQQ',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch {
  firestoreInstance = getFirestore(app);
}

export const db = firestoreInstance;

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
    providerInfo: {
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
    operationType,
    path,
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
      providerInfo: [],
    },
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return (
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  );
}

export function isQuotaExceededError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.toLowerCase().includes('quota exceeded') || msg.includes('resource-exhausted');
}

export async function testFirestoreConnection(): Promise<{
  ok: boolean;
  errorMessage?: string;
}> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return {
        ok: false,
        errorMessage: 'Unable to reach Firebase Firestore. Please check your internet connection and Firebase config.',
      };
    }
    if (isPermissionDeniedError(error)) {
      return {
        ok: false,
        errorMessage: 'Firestore security rules are blocking access. Please publish the rules from firestore.rules in your Firebase Console.',
      };
    }
    if (isQuotaExceededError(error)) {
      return {
        ok: false,
        errorMessage: 'Daily Firebase Firestore quota exceeded. Quota resets at midnight Pacific.',
      };
    }
    // Missing 'test/connection' doc is normal and confirms connectivity
    return { ok: true };
  }
}
