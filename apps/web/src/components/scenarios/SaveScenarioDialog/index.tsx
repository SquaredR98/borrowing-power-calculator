'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import styles from './styles.module.css';

export type SaveMode = 'update' | 'create';

interface SaveScenarioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Name of the scenario being edited, or null when saving a new one. */
  currentName: string | null;
  /** Resolves to an error message to show, or nothing on success. */
  onSave: (name: string, mode: SaveMode) => Promise<string | void>;
}

/**
 * Name a scenario and save it. For an existing scenario the broker can
 * update it in place or save a copy under a new name.
 */
export function SaveScenarioDialog({
  open,
  onOpenChange,
  currentName,
  onSave,
}: SaveScenarioDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Keyed so the form resets each time the dialog opens. */}
        {open && <SaveForm key={currentName ?? ''} currentName={currentName} onSave={onSave} />}
      </DialogContent>
    </Dialog>
  );
}

function SaveForm({
  currentName,
  onSave,
}: Pick<SaveScenarioDialogProps, 'currentName' | 'onSave'>) {
  const [name, setName] = useState(currentName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<SaveMode | null>(null);
  const editing = currentName !== null;

  async function save(mode: SaveMode) {
    if (!name.trim()) {
      setError('Give the scenario a name');
      return;
    }
    setSaving(mode);
    setError((await onSave(name.trim(), mode)) ?? null);
    setSaving(null);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(editing ? 'update' : 'create');
      }}
      className={styles.form}
    >
      <DialogHeader>
        <DialogTitle>{editing ? 'Save changes' : 'Save scenario'}</DialogTitle>
        <DialogDescription>
          Saves the client&apos;s details and recalculates the results on the server.
        </DialogDescription>
      </DialogHeader>
      <div className={styles.field}>
        <Label htmlFor="scenario-name">Scenario name</Label>
        <Input
          id="scenario-name"
          autoFocus
          maxLength={100}
          placeholder="e.g. Smith family, refinance"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'scenario-name-error' : undefined}
        />
        {error && (
          <p id="scenario-name-error" role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
      <DialogFooter>
        {editing && (
          <Button
            type="button"
            variant="outline"
            disabled={saving !== null}
            onClick={() => void save('create')}
          >
            {saving === 'create' ? 'Saving…' : 'Save as new'}
          </Button>
        )}
        <Button type="submit" disabled={saving !== null}>
          {saving === (editing ? 'update' : 'create') ? 'Saving…' : 'Save'}
        </Button>
      </DialogFooter>
    </form>
  );
}
