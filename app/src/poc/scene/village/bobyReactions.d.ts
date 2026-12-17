export interface BobyReaction {
  expr: string;
  anim: string;
  duration: number;
  line: string;
}

export const BOBY_REACTIONS: BobyReaction[];

export function createBobyBehavior(
  boby: { setExpression(expr: string): void; play(anim: string): void } | null,
  options?: { idleAnim?: string; greetDuration?: number },
): {
  update(dt: number): void;
  triggerNextReaction(): BobyReaction;
};
