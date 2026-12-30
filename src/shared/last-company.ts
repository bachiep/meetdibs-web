/** The company opened last on this device, to start with next time. */
export function lastCompany(): string | null {
  try {
    return localStorage.getItem('company');
  } catch {
    return null; // Storage is blocked: people choose each time.
  }
}

export function rememberCompany(id: string): void {
  try {
    localStorage.setItem('company', id);
  } catch {
    // As above.
  }
}
