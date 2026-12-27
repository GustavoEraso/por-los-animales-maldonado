'use client';

import { useEffect, useState } from 'react';
import {
  collection,
  limit as firestoreLimit,
  onSnapshot,
  orderBy,
  query,
  where,
  type WhereFilterOp,
} from 'firebase/firestore';
import { db } from '@/firebase';

export interface FirestoreSubscriptionFilter {
  field: string;
  operator: WhereFilterOp;
  value: string | number | boolean | null | string[] | number[];
}

export interface FirestoreSubscriptionOptions {
  filters?: FirestoreSubscriptionFilter[];
  orderByField?: string;
  orderDirection?: 'asc' | 'desc';
  limitCount?: number;
  enabled?: boolean;
}

interface SubscriptionResult<T> {
  items: Array<T & { id: string }>;
  loading: boolean;
  error: string | null;
}

/**
 * Subscribes to a Firestore collection with optional filters, ordering and limit.
 *
 * @param collectionName - Firestore collection name
 * @param options - Query options
 * @returns Live items plus loading/error flags
 */
export function useFirestoreCollection<T>(
  collectionName: string,
  options: FirestoreSubscriptionOptions = {}
): SubscriptionResult<T> {
  const {
    filters = [],
    orderByField,
    orderDirection = 'asc',
    limitCount,
    enabled = true,
  } = options;
  const serializedFilters = JSON.stringify(filters);

  const [items, setItems] = useState<Array<T & { id: string }>>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const parsedFilters: FirestoreSubscriptionFilter[] = JSON.parse(serializedFilters);
    const constraints = [
      ...parsedFilters.map((filter) => where(filter.field, filter.operator, filter.value)),
      ...(orderByField ? [orderBy(orderByField, orderDirection)] : []),
      ...(limitCount ? [firestoreLimit(limitCount)] : []),
    ];

    const unsubscribe = onSnapshot(
      query(collection(db, collectionName), ...constraints),
      (snapshot) => {
        const mappedItems = snapshot.docs.map(
          (documentSnapshot) =>
            ({
              id: documentSnapshot.id,
              ...documentSnapshot.data(),
            }) as T & { id: string }
        );
        setItems(mappedItems);
        setError(null);
        setLoading(false);
      },
      (subscriptionError) => {
        setError(subscriptionError.message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [collectionName, serializedFilters, orderByField, orderDirection, limitCount, enabled]);

  return { items, loading, error };
}
