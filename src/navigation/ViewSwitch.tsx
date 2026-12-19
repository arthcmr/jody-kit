import { IconBoardView, IconListView } from '../icons';
import { ViewToggle } from '../primitives';

/** Which view of the board is showing. */
export type BoardView = 'board' | 'list';

export interface ViewSwitchProps {
  /** Current view. */
  value: BoardView;
  /** Called with the picked view. */
  onChange: (value: BoardView) => void;
  /** Visible strings. */
  labels?: { group?: string; board?: string; list?: string };
  /** Classes for the switch. */
  className?: string;
}

/** The board or list switch at the top right: two icon buttons in one pill. */
export function ViewSwitch({ value, onChange, labels, className }: ViewSwitchProps) {
  const L = { group: 'View', board: 'Board view', list: 'List view', ...labels };
  return (
    <ViewToggle<BoardView>
      aria-label={L.group}
      variant="ink"
      value={value}
      onChange={onChange}
      className={className}
      options={[
        { value: 'board', label: L.board, icon: <IconBoardView size={20} /> },
        { value: 'list', label: L.list, icon: <IconListView size={20} /> },
      ]}
    />
  );
}
