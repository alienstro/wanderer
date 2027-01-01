export interface TabBarItem<Id extends string> {
  id: Id;
  label: string;
  /** A count after the label, such as the number of chats. */
  count?: number;
}

/**
 * The tabs of a profile page: centered labels, with an accent line under the picked tab. Each tab controls the panel with the id `${idPrefix}-${id}`, and has the id `${idPrefix}-${id}-tab`.
 */
export function TabBar<Id extends string>({
  label,
  idPrefix,
  tabs,
  current,
  onPick,
}: {
  label: string;
  idPrefix: string;
  tabs: TabBarItem<Id>[];
  current: Id;
  onPick: (id: Id) => void;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex w-full justify-center gap-7">
      {tabs.map((item) => {
        const on = item.id === current;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${idPrefix}-${item.id}-tab`}
            aria-selected={on}
            aria-controls={`${idPrefix}-${item.id}`}
            onClick={() => onPick(item.id)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-[17px] font-semibold ${on ? "text-text shadow-[inset_0_-2px_0_var(--color-accent)]" : "text-muted"}`}
          >
            {item.label}
            {item.count !== undefined && <span>({item.count})</span>}
          </button>
        );
      })}
    </div>
  );
}
