export interface FinalityStatus {
  success: boolean;
  error?: string | null;
}

export interface SubmittedTransaction extends FinalityStatus {
  digest: string;
}

export interface FinalityDependencies<TTransaction, TConfirmation extends SubmittedTransaction> {
  sender: string;
  transaction: TTransaction & { setSender(sender: string): void };
  simulate(transaction: TTransaction): Promise<FinalityStatus>;
  execute(transaction: TTransaction): Promise<SubmittedTransaction>;
  wait(digest: string): Promise<TConfirmation>;
  onConfirmed?(confirmation: TConfirmation): Promise<void> | void;
}

function failure(stage: string, status: FinalityStatus): Error {
  return new Error(`${stage} failed: ${status.error ?? 'unknown execution failure'}`);
}

export async function executeWithFinality<TTransaction, TConfirmation extends SubmittedTransaction>(
  dependencies: FinalityDependencies<TTransaction, TConfirmation>,
): Promise<TConfirmation> {
  dependencies.transaction.setSender(dependencies.sender);
  const simulation = await dependencies.simulate(dependencies.transaction);
  if (!simulation.success) throw failure('Simulation', simulation);

  const submitted = await dependencies.execute(dependencies.transaction);
  if (!submitted.success) throw failure('Submission', submitted);

  const confirmation = await dependencies.wait(submitted.digest);
  if (!confirmation.success) throw failure('Confirmation', confirmation);
  if (confirmation.digest !== submitted.digest) {
    throw new Error(`Transaction digest mismatch: submitted ${submitted.digest}, confirmed ${confirmation.digest}`);
  }

  await dependencies.onConfirmed?.(confirmation);
  return confirmation;
}
