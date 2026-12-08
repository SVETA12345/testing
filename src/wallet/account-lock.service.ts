import { Injectable } from '@nestjs/common';

@Injectable()
export class AccountLockService {
  private readonly tails = new Map<number, Promise<void>>();

  async runExclusive<T>(
    accountIds: number[],
    fn: () => Promise<T>,
  ): Promise<T> {
    const ids = Array.from(new Set(accountIds)).sort((a, b) => a - b);
    return this.acquire(ids, 0, fn);
  }

  private async acquire<T>(
    ids: number[],
    index: number,
    fn: () => Promise<T>,
  ): Promise<T> {
    if (index >= ids.length) {
      return fn();
    }

    const id = ids[index];
    const previous = this.tails.get(id) ?? Promise.resolve();

    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tails.set(
      id,
      previous.then(() => current),
    );

    await previous;
    try {
      return await this.acquire(ids, index + 1, fn);
    } finally {
      release();
    }
  }
}
