import { createContext, useContext } from 'react';
import type { Visit } from '../lib/visit';

type Store = {
  visit: Visit;
  changeBranch: () => void;
};

export const StoreContext = createContext<Store>(null!);
export const useStore = () => useContext(StoreContext);
