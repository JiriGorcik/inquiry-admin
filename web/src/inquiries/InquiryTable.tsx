import { Link } from 'react-router';
import { columnLabels, formatDate, statusLabels } from './labels.ts';
import type { InquiryWithNoteCount } from '@inquiry-admin/shared';
import {
  columnVisibilityFeature,
  createColumnHelper,
  functionalUpdate,
  rowSortingFeature,
  type SortingState,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';
import { useInquirySettings } from './tablePreferencesStore.ts';

const features = tableFeatures({ rowSortingFeature, columnVisibilityFeature });
const helper = createColumnHelper<typeof features, InquiryWithNoteCount>();

const columns = helper.columns([
  helper.accessor('name', {
    header: columnLabels.name,
    cell: ({ row }) => (
      <Link to={`/inquiries/${row.original.id}`}>{row.original.name}</Link>
    ),
  }),
  helper.accessor('service', {
    header: columnLabels.service,
    enableSorting: false,
    cell: (service) => `${service.getValue()}`,
  }),
  helper.accessor('createdAt', {
    header: columnLabels.createdAt,
    cell: ({ row }) => formatDate(row.original.createdAt),
  }),
  helper.accessor('noteCount', {
    header: columnLabels.noteCount,
    enableSorting: false,
    cell: (noteCount) => `${noteCount.getValue()}`,
  }),
  helper.accessor('status', {
    header: columnLabels.status,
    cell: ({ row }) => (
      <span className={`badge badge-${row.original.status}`}>
        {statusLabels[row.original.status]}
      </span>
    ),
  }),
]);

type InquiryTableProps = {
  data: InquiryWithNoteCount[];
  sort: string;
  order: 'asc' | 'desc';
  onSortChange: (sort: string, order: 'asc' | 'desc') => void;
};

const InquiryTable = ({
  data,
  sort,
  order,
  onSortChange,
}: InquiryTableProps) => {
  const sorting: SortingState = [{ id: sort, desc: order === 'desc' }];
  const columnVisibility = useInquirySettings(
    (state) => state.columnVisibility,
  );
  const density = useInquirySettings((state) => state.density);

  const table = useTable({
    features,
    columns,
    data,
    state: { sorting, columnVisibility },
    manualSorting: true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    onSortingChange: (updater) => {
      const [next] = functionalUpdate(updater, sorting);
      if (next) onSortChange(next.id, next.desc ? 'desc' : 'asc');
    },
  });

  const getAriaSort = (sorted: false | 'asc' | 'desc') => {
    if (sorted === 'asc') return 'ascending';
    if (sorted === 'desc') return 'descending';
    if (sorted === false) return;
  };

  return (
    <div className="table-scroll">
      <table className={density === 'compact' ? 'compact' : undefined}>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={getAriaSort(header.column.getIsSorted())}
                >
                  {header.column.getCanSort() ? (
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      <table.FlexRender header={header} />
                    </button>
                  ) : (
                    <table.FlexRender header={header} />
                  )}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>
                  <table.FlexRender cell={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
export default InquiryTable;
