// Stops the form being used to flood someone else's inbox, or to use up the day's sending quota.
//
// Counts live in memory and reset each day (UTC) and on restart. IP addresses are therefore never
// written anywhere, which the Privacy Policy states. The email address is not counted or kept.
const PER_REPORT = 3;
const PER_IP = 5;

export class SendLimits {
  private day = '';
  private total = 0;
  private counts = new Map<string, number>();

  constructor(
    private readonly perDay: number,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /** Take one send, or return false. Call the returned function to give it back if sending fails. */
  take(reportId: string, ip: string): false | (() => void) {
    const today = this.now().toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.total = 0;
      this.counts.clear();
    }
    const keys: Array<[string, number]> = [
      [`report:${reportId}`, PER_REPORT],
      [`ip:${ip}`, PER_IP],
    ];
    if (this.total >= this.perDay) return false;
    if (keys.some(([k, max]) => (this.counts.get(k) ?? 0) >= max)) return false;

    const add = (n: number) => {
      this.total += n;
      for (const [k] of keys) this.counts.set(k, (this.counts.get(k) ?? 0) + n);
    };
    add(1);
    return () => {
      if (this.day === today) add(-1);
    };
  }
}
