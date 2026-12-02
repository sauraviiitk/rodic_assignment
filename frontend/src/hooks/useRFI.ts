import { useContext } from 'react';
import { RFIContext } from '@/store/RFIContext';

export function useRFI() {
  const ctx = useContext(RFIContext);
  if (!ctx) {
    throw new Error('useRFI must be used inside an RFIProvider');
  }
  return ctx;
}
