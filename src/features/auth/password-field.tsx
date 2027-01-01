import { Eye, EyeOff } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { hasProblem } from '../../shared/field-problem';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';

const SHORTEST = 15;

type PasswordFieldProps = Omit<ComponentProps<typeof Field>, 'type' | 'maxLength' | 'beside'>;

export function PasswordField(props: PasswordFieldProps) {
  const [isShown, setShown] = useState(false);
  return (
    <Field
      {...props}
      type={isShown ? 'text' : 'password'}
      maxLength={256}
      beside={
        <Button
          kind="icon"
          aria-label="Hiện mật khẩu"
          aria-pressed={isShown}
          onClick={() => setShown(!isShown)}
        >
          {isShown ? <EyeOff /> : <Eye />}
        </Button>
      }
    />
  );
}

export const isTooShort = (password: string) => password.length < SHORTEST;

/** Why a new password cannot be used; `field` is what the API calls it. */
export function newPasswordProblem(password: string, error: Error | null, field: string) {
  if (isTooShort(password)) return `Cần ít nhất ${SHORTEST} ký tự, ví dụ vài từ ghép lại.`;
  if (hasProblem(error, field, 'common')) return 'Mật khẩu này dễ đoán. Hãy chọn câu khác.';
  return undefined;
}
