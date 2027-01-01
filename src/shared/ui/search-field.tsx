import { Search } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type ComponentProps } from 'react';
import { Field } from './field';
import styles from './search-field.module.css';

export const LONGEST_SEARCH = 100;
const TYPING_MS = 250;

/** Searches while somebody types, once they pause. `q` is what is searched for now. */
export function useSearchText(q: string, onSearch: () => void) {
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // A filter may change between the keystroke and the delayed search.
  const latestSearch = useRef(onSearch);
  useLayoutEffect(() => {
    latestSearch.current = onSearch;
  }, [onSearch]);
  // The field leads while somebody types in it; otherwise it follows the address.
  useEffect(() => {
    if (document.activeElement !== field.current) field.current!.value = q;
  }, [q]);
  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    /** What is in the field now, so that a search about to start is not lost. */
    read: () => {
      clearTimeout(timer.current);
      return field.current!.value.trim();
    },
    input: {
      ref: field,
      defaultValue: q,
      onChange: () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => latestSearch.current(), TYPING_MS);
      },
    },
  };
}

export const SearchField = (props: ComponentProps<typeof Field>) => (
  <div className={styles.search}>
    <Search />
    <Field type="search" autoComplete="off" maxLength={LONGEST_SEARCH} {...props} />
  </div>
);
