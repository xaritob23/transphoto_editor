import { useEffect } from 'react';
import { initApp } from './appLogic';

export default function App() {
  useEffect(() => {
    initApp();
  }, []);
  return null;
}
