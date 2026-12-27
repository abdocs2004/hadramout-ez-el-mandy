import { useEffect, useReducer } from 'react';
import { state, subscribe } from '@/client/store.js';

// يعيد رسم المكوّن لما السلة أو المستخدم يتغيروا
export function useStore() {
  const [, rerender] = useReducer((n) => n + 1, 0);
  useEffect(() => subscribe(rerender), []);
  return state;
}
