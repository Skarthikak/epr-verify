export class CircuitBreaker {
  private failures = 0;
  private openedUntil = 0;

  constructor(
    private readonly failureLimit: number,
    private readonly openMs: number,
  ) {}

  isOpen(now = Date.now()) {
    return now < this.openedUntil;
  }

  recordSuccess() {
    this.failures = 0;
  }

  recordFailure(now = Date.now()) {
    this.failures += 1;
    if (this.failures >= this.failureLimit) {
      this.openedUntil = now + this.openMs;
      this.failures = 0;
    }
  }

  reset() {
    this.failures = 0;
    this.openedUntil = 0;
  }
}
