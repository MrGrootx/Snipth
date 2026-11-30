export class Mailbox<T> {
  private readonly queue: T[] = [];
  private waiter: ((value: T) => void) | null = null;

  push(value: T) {
    const { waiter } = this;
    if (waiter) {
      this.waiter = null;
      waiter(value);
    } else {
      this.queue.push(value);
    }
  }

  next(): Promise<T> {
    if (this.queue.length > 0) {
      return Promise.resolve(this.queue.shift() as T);
    }
    return new Promise((resolve) => {
      this.waiter = resolve;
    });
  }
}
