// Which checkout folder an agent starts in: the one asked for, or the project's only active checkout. The path comes from the backend, never the renderer.
interface Checkout { checkout_id: number; state: string; path: string }

export function pickFolder(result: { data?: { checkouts?: Checkout[] } }, checkoutId?: number): string {
  const all = result?.data?.checkouts ?? [];
  const active = all.filter((c) => c.state === 'active');
  const chosen = checkoutId === undefined ? (active.length === 1 ? active[0] : undefined) : all.find((c) => c.checkout_id === checkoutId);
  if (chosen) return chosen.path;
  if (checkoutId === undefined && active.length > 1) throw new Error('This project has several checkouts: choose which folder to work in.');
  throw new Error('There is no folder to work in: this project has no active checkout.');
}
