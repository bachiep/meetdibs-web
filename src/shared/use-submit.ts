import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { useRef } from 'react';

/** A mutation that ignores a second click made before the screen had time to change. */
export function useSubmit<Data, Input = void>(options: UseMutationOptions<Data, Error, Input>) {
  const busy = useRef(false);
  const mutation = useMutation(options);

  const submit = (input: Input) => {
    if (busy.current) return;
    busy.current = true;
    void mutation
      .mutateAsync(input)
      .catch(() => undefined) // shown through `error`
      .finally(() => {
        busy.current = false;
      });
  };
  return { submit, error: mutation.error, isSending: mutation.isPending, reset: mutation.reset };
}
