interface RangeLimits {
  from?: number; // incluido
  below?: number; // excluido
  upTo?: number; // incluido
}

// Rango continuo de valores: ningún decimal queda entre dos rangos
export class TargetRange {
  private constructor(private readonly limits: RangeLimits) {}

  static create(limits: RangeLimits): TargetRange {
    return new TargetRange({ ...limits });
  }

  contains(value: number): boolean {
    const { from = -Infinity, below = Infinity, upTo = Infinity } = this.limits;
    return value >= from && value < below && value <= upTo;
  }
}
