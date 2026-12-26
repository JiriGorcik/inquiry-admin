import { Link } from 'react-router';
import { formatDate, statusLabels } from './labels.ts';
import type { InquiryWithNoteCount } from '@inquiry-admin/shared';
import {
  columnVisibilityFeature,
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table';

const features = tableFeatures({ rowSortingFeature, columnVisibilityFeature });
const helper = createColumnHelper<typeof features, InquiryWithNoteCount>();

const columns = helper.columns([
  helper.accessor('name', {
    header: 'Zákazník',
    cell: ({ row }) => (
      <Link to={`/inquiries/${row.original.id}`}>{row.original.name}</Link>
    ),
  }),
  helper.accessor('service', {
    header: 'Služba',
    cell: (service) => `${service.getValue()}`,
  }),
  helper.accessor('createdAt', {
    header: 'Přijato',
    cell: ({ row }) => formatDate(row.original.createdAt),
  }),
  helper.accessor('noteCount', {
    header: 'Poznámky',
    cell: (noteCount) => `${noteCount.getValue()}`,
  }),
  helper.accessor('status', {
    header: 'Stav',
    cell: ({ row }) => (
      <span className={`badge badge-${row.original.status}`}>
        {statusLabels[row.original.status]}
      </span>
    ),
  }),
]);

const InquiryTable = ({ data }: { data: InquiryWithNoteCount[] }) => {
  const table = useTable({ features, columns, data });

  return (
    <div className="table-scroll">
      <table>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th key={header.id} scope="col">
                  <button
                    type="button"
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <table.FlexRender header={header}></table.FlexRender>
                  </button>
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
