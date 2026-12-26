import { useInquirySettings } from './tablePreferencesStore.ts';

const hideableColumns = [
  { id: 'service', label: 'Služba' },
  { id: 'createdAt', label: 'Přijato' },
  { id: 'noteCount', label: 'Poznámky' },
  { id: 'status', label: 'Stav' },
];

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
        {hideableColumns.map(({ id, label }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={columnVisibility[id] ?? true}
              onChange={() => toggleColumn(id)}
            />
            {label}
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
