'use client';

import { FolderOpen, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { LenderRules } from '@bp/shared';

import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { formatPercent } from '@/lib/format';

import styles from './styles.module.css';

/**
 * What the results area shows before the first calculation: what the tool does,
 * a one-click example, and the lenders it compares (read live from the API, so
 * a lender added on the admin screen appears here too).
 */
export function EmptyState({
  onTryExample,
  onOpenScenarios,
}: {
  onTryExample: () => void;
  onOpenScenarios: () => void;
}) {
  const [lenders, setLenders] = useState<LenderRules[] | null>(null);

  useEffect(() => {
    // A failure only hides the preview; the rest of the screen still works.
    api.lenders().then(setLenders, () => setLenders([]));
  }, []);

  return (
    <div className={styles.empty}>
      <div className={styles.intro}>
        <h2 className={styles.title}>Compare what each lender will lend</h2>
        <p className={styles.text}>
          Enter the client once. Each lender applies its own rules, and you see the maximum from
          every lender side by side, with the step-by-step reason for each number.
        </p>
        <div className={styles.actions}>
          <Button size="lg" onClick={onTryExample}>
            <Sparkles aria-hidden /> Try an example client
          </Button>
          <Button size="lg" variant="outline" onClick={onOpenScenarios}>
            <FolderOpen aria-hidden /> Open a saved scenario
          </Button>
        </div>
      </div>

      {lenders && lenders.length > 0 && (
        <section aria-labelledby="lenders-preview" className={styles.preview}>
          <h3 id="lenders-preview" className={styles.previewHeading}>
            Lenders compared
          </h3>
          <ul className={styles.lenders}>
            {lenders.map((l) => (
              <li key={l.id} className={styles.lender}>
                <p className={styles.lenderName}>{l.name}</p>
                <dl className={styles.facts}>
                  <div>
                    <dt className={styles.factLabel}>Rate</dt>
                    <dd className={styles.factValue}>{formatPercent(l.interestRatePct)}</dd>
                  </div>
                  <div>
                    <dt className={styles.factLabel}>Buffer</dt>
                    <dd className={styles.factValue}>+{formatPercent(l.assessmentBufferPct)}</dd>
                  </div>
                  <div>
                    <dt className={styles.factLabel}>Max DTI</dt>
                    <dd className={styles.factValue}>{l.maxDebtToIncome}×</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
