import { useRef, useState, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field, LongField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { changeMeeting, isMeetingUrl, WRONG_LINK, type Meeting } from '../booking/booking-api';
import { useRefresh } from '../booking/use-meeting';
import styles from './meetings.module.css';

type Texts = Pick<Meeting, 'title' | 'description' | 'meetingUrl'>;
const FIELDS = ['title', 'description', 'meetingUrl'] as const;
const names = { title: 'Nội dung họp', description: 'Mô tả', meetingUrl: 'Link họp online' };

/** The parts of `texts` that are not the same in `before`. */
function changed(texts: Texts, before: Texts): Partial<Texts> {
  return Object.fromEntries(
    FIELDS.filter((key) => texts[key] !== before[key]).map((key) => [key, texts[key]]),
  );
}

interface EditDialogProps {
  /** As it is now: it may change while somebody is typing here. */
  meeting: Meeting;
  onSaved: () => void;
  onClose: () => void;
}

/** Changes what a meeting is about. When and where it is moves on the booking page. */
export function EditDialog({ meeting, onSaved, onClose }: EditDialogProps) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [first] = useState(meeting);
  const [title, setTitle] = useState(first.title);
  const [description, setDescription] = useState(first.description ?? '');
  const [link, setLink] = useState(first.meetingUrl ?? '');
  const [isChecked, setChecked] = useState(false);

  const save = useSubmit({
    // Only what was typed here, so that a change to another field stays.
    mutationFn: async () => {
      const typed = {
        title: title.trim(),
        description: description.trim() || null,
        meetingUrl: link.trim() || null,
      };
      return changeMeeting(company, meeting.id, {
        version: meeting.version,
        ...changed(typed, first),
      });
    },
    onSuccess: (saved) => {
      void refresh(saved);
      onSaved();
      dialog.current?.close();
    },
    // The newest version explains why it was refused.
    onError: async (error) => {
      if (!isNoAnswer(error)) await refresh();
    },
  });

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    flushSync(() => setChecked(true));
    const wrong = form.current?.querySelector<HTMLElement>('[aria-invalid=true]');
    if (wrong) wrong.focus();
    else save.submit();
  };
  const isStale = meeting.version !== first.version;
  const news = changed(meeting, first);

  return (
    <Dialog ref={dialog} title="Sửa nội dung" onClose={onClose}>
      <form ref={form} onSubmit={onSubmit} noValidate>
        <Field
          label={names.title}
          autoComplete="off"
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          error={isChecked && !title.trim() ? 'Nhập nội dung họp.' : undefined}
        />
        <LongField
          label={names.description}
          rows={4}
          maxLength={2000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <Field
          label={names.meetingUrl}
          type="url"
          autoComplete="off"
          placeholder="https://"
          maxLength={2048}
          value={link}
          onChange={(event) => setLink(event.target.value)}
          error={
            isChecked && link.trim() !== '' && !isMeetingUrl(link.trim()) ? WRONG_LINK : undefined
          }
        />
        {isStale ? (
          <Notice kind="warning">
            <strong>Cuộc họp vừa được người khác sửa.</strong>{' '}
            {FIELDS.filter((key) => key in news).map((key) => (
              <span key={key} className={styles.news}>
                {names[key]} mới: {news[key] ?? 'để trống'}
              </span>
            ))}
            Chữ bạn gõ vẫn còn. Bấm “Lưu” để dùng chữ của bạn, hoặc “Đóng” để giữ bản mới.
          </Notice>
        ) : (
          save.error && (
            <Notice kind="error">
              {isNoAnswer(save.error)
                ? 'Chưa biết đã lưu được chưa. Bấm “Lưu” lần nữa, sẽ không lưu hai lần.'
                : save.error.message}
            </Notice>
          )
        )}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" sending={save.isSending}>
            {save.isSending ? 'Đang lưu…' : 'Lưu'}
          </Button>
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}
