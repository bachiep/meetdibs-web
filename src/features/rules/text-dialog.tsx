import { useRef, useState, type SyntheticEvent } from 'react';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { LongField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import styles from './rules.module.css';

interface TextDialogProps {
  title: string;
  label: string;
  value: string;
  maxLength: number;
  /** Said when the field is left empty; without it an empty field may be saved. */
  emptyError?: string;
  save: (text: string) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
}

/** Edits one longer text. */
export function TextDialog(props: TextDialogProps) {
  const { title, label, value, maxLength, emptyError, onSaved, onClose } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(value);
  const [isChecked, setChecked] = useState(false);
  const save = useSubmit({
    mutationFn: props.save,
    onSuccess: () => {
      onSaved();
      dialog.current?.close();
    },
  });
  const isMissing = emptyError !== undefined && !text.trim();

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (isMissing) field.current?.focus();
    else save.submit(text.trim());
  };

  return (
    <Dialog ref={dialog} title={title} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <LongField
          label={label}
          rows={9}
          maxLength={maxLength}
          ref={field}
          value={text}
          onChange={(event) => setText(event.target.value)}
          error={isChecked && isMissing ? emptyError : undefined}
        />
        {save.error && <Notice kind="error">{save.error.message}</Notice>}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" sending={save.isSending}>
            Lưu
          </Button>
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}
