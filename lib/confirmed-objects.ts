export interface CreatedSuiObject<TOwner = unknown> {
  objectId: string;
  type: string | null;
  owner: TOwner | null;
}

interface ConfirmationObject<TOwner> {
  objectId: string;
  idOperation: string;
  outputOwner: TOwner | null;
}

interface ConfirmationTransaction<TOwner> {
  effects: { changedObjects: ConfirmationObject<TOwner>[] };
  objectTypes: Record<string, string>;
}

interface ConfirmationResult<TOwner> {
  Transaction?: ConfirmationTransaction<TOwner>;
  FailedTransaction?: ConfirmationTransaction<TOwner>;
}

export function createdObjectsFromConfirmation<TOwner>(result: ConfirmationResult<TOwner>): CreatedSuiObject<TOwner>[] {
  const transaction = result.Transaction ?? result.FailedTransaction;
  if (!transaction) throw new Error('Confirmation did not contain a transaction result');
  return transaction.effects.changedObjects
    .filter((object) => object.idOperation === 'Created')
    .map((object) => ({
      objectId: object.objectId,
      type: transaction.objectTypes[object.objectId] ?? null,
      owner: object.outputOwner,
    }));
}
