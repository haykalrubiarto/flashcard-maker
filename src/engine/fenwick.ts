/**
 * Fenwick (binary indexed) tree over non-negative integer weights.
 * Changing one weight and finding the item at a point in the cumulative
 * distribution are both O(log n); the total is O(1).
 */
export class FenwickTree {
  private readonly tree: number[];
  private readonly weights: number[];
  private readonly topBit: number;
  private sum = 0;

  constructor(weights: readonly number[]) {
    const n = weights.length;
    this.weights = [...weights];
    this.tree = [0, ...weights];
    for (let i = 1; i <= n; i++) {
      this.sum += this.weights[i - 1]!;
      const parent = i + (i & -i);
      if (parent <= n) this.tree[parent]! += this.tree[i]!;
    }
    this.topBit = n === 0 ? 0 : 2 ** Math.floor(Math.log2(n));
  }

  get total(): number {
    return this.sum;
  }

  set(index: number, weight: number): void {
    const delta = weight - this.weights[index]!;
    if (delta === 0) return;
    this.weights[index] = weight;
    this.sum += delta;
    for (let i = index + 1; i < this.tree.length; i += i & -i) this.tree[i]! += delta;
  }

  /** The index whose cumulative range contains `target`, for 0 <= target < total. */
  find(target: number): number {
    let position = 0;
    let remaining = target;
    for (let step = this.topBit; step > 0; step >>= 1) {
      const next = position + step;
      if (next < this.tree.length && this.tree[next]! <= remaining) {
        position = next;
        remaining -= this.tree[next]!;
      }
    }
    return position;
  }
}
