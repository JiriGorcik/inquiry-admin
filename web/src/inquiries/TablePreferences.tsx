import { columnLabels } from './labels.ts';
import { useInquirySettings } from './tablePreferencesStore.ts';

const hideableColumns = [
  'service',
  'createdAt',
  'noteCount',
  'status',
] as const;

const TablePreferences = () => {
  const columnVisibility = useInquirySettings(
    (state) => state.columnVisibility,
  );
  const density = useInquirySettings((state) => state.density);
  const toggleColumn = useInquirySettings((state) => state.toggleColumn);
  const setDensity = useInquirySettings((state) => state.setDensity);

  return (
    <div className="table-preferences">
      <fieldset>
        <legend>Sloupce</legend>
        {hideableColumns.map((id) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={columnVisibility[id] ?? true}
              onChange={() => toggleColumn(id)}
            />
            {columnLabels[id]}
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor="density">Výška řádků</label>
        <select
          id="density"
          value={density}
          onChange={(e) =>
            setDensity(e.target.value === 'compact' ? 'compact' : 'normal')
          }
        >
          <option value="normal">Normální</option>
          <option value="compact">Nízká</option>
        </select>
      </div>
    </div>
  );
};
export default TablePreferences;
