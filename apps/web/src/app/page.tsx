import { CalculatorWorkspace } from '@/components/calculator/calculator-workspace';

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Borrowing power</h1>
        <p className="text-sm text-muted-foreground">
          How much this client can borrow from each lender, using each lender&apos;s own rules.
        </p>
      </header>
      <CalculatorWorkspace />
    </main>
  );
}
