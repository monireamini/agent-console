export type CalculatorResult = { ok: boolean; output: string };

const EXPRESSION = /(\d+(?:\.\d+)?)\s*([+*/-])\s*(\d+(?:\.\d+)?)/;

export function findExpression(prompt: string): string | null {
  return EXPRESSION.exec(prompt)?.[0] ?? null;
}

export function calculate(expression: string): CalculatorResult {
  const match = EXPRESSION.exec(expression);
  if (!match) return { ok: false, output: "Not a calculation." };

  const left = Number(match[1]);
  const right = Number(match[3]);

  let value: number;
  switch (match[2]) {
    case "+":
      value = left + right;
      break;
    case "-":
      value = left - right;
      break;
    case "*":
      value = left * right;
      break;
    default:
      if (right === 0) return { ok: false, output: "Division by zero" };
      value = left / right;
  }

  return { ok: true, output: String(Math.round(value * 1e6) / 1e6) };
}
