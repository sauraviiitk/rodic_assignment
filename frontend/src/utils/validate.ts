import { parseChainageInput } from './format';

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateChainagePair(
  chainageFromRaw: string,
  chainageToRaw: string
): { valid: boolean; fromError?: string; toError?: string; fromNum?: number; toNum?: number } {
  const fromNum = parseChainageInput(chainageFromRaw);
  const toNum = parseChainageInput(chainageToRaw);

  let fromError: string | undefined;
  let toError: string | undefined;

  if (fromNum === null || fromNum < 0) {
    fromError = 'Enter a valid Chainage From (e.g. CH 15+250 or 15.25).';
  }
  if (toNum === null || toNum < 0) {
    toError = 'Enter a valid Chainage To (e.g. CH 15+500 or 15.50).';
  }
  if (fromNum !== null && toNum !== null && toNum < fromNum) {
    toError = 'Chainage To must be greater than or equal to Chainage From.';
  }

  return {
    valid: !fromError && !toError,
    fromError,
    toError,
    fromNum: fromNum ?? undefined,
    toNum: toNum ?? undefined,
  };
}
