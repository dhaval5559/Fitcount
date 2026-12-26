import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiEdit2, FiSearch, FiTrash2 } from 'react-icons/fi';
import { useFitness } from '../context/FitnessContext';
import { estimateRecordCalories, formatDisplayDate } from '../utils/calculations';
import { formatAmount, formatCalories } from '../utils/exerciseData';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function History() {
  const { exercises, calorieOptions, deleteExerciseRecord } = useFitness();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('desc');
  const [groupByDate, setGroupByDate] = useState(true);

  const years = useMemo(() => {
    const set = new Set(exercises.map((item) => Number(item.date.slice(0, 4))));
    set.add(new Date().getFullYear());
    return [...set].sort((a, b) => b - a);
  }, [exercises]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return exercises
      .filter((record) => {
        if (dateFilter && record.date !== dateFilter) return false;
        if (yearFilter !== 'all' && Number(record.date.slice(0, 4)) !== Number(yearFilter)) {
          return false;
        }
        if (monthFilter !== 'all' && Number(record.date.slice(5, 7)) !== Number(monthFilter)) {
          return false;
        }
        if (query) {
          const haystack = `${record.name} ${record.category} ${record.unit} ${record.notes || ''} ${record.date}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const byDate = a.date.localeCompare(b.date);
        const result = byDate !== 0 ? byDate : String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
        return sortOrder === 'desc' ? -result : result;
      });
  }, [exercises, search, dateFilter, yearFilter, monthFilter, sortOrder]);

  // Group consecutive records with the same date when date-wise view is enabled.
  const grouped = useMemo(() => {
    if (!groupByDate) return [{ date: null, records: filtered }];
    const groups = [];
    filtered.forEach((record) => {
      const last = groups[groups.length - 1];
      if (last && last.date === record.date) {
        last.records.push(record);
      } else {
        groups.push({ date: record.date, records: [record] });
      }
    });
    return groups;
  }, [filtered, groupByDate]);

  const filteredCalories = useMemo(
    () =>
      Math.round(
        filtered.reduce((sum, record) => sum + estimateRecordCalories(record, calorieOptions), 0) * 10
      ) / 10,
    [filtered, calorieOptions]
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <span className="eyebrow">All Records</span>
          <h2>Exercise History</h2>
          <p className="muted">
            Search, filter, edit or delete any saved workout. All records are stored permanently
            in this browser until you remove them.
          </p>
        </div>
        <div className="calendar-details__badges">
          {filteredCalories > 0 && (
            <span className="badge badge--orange">
              ≈ {formatCalories(filteredCalories)} estimated
            </span>
          )}
          <span className="badge badge--green">{filtered.length} of {exercises.length} records</span>
        </div>
      </div>

      <section className="card filter-bar filter-bar--wrap">
        <div className="search-box">
          <FiSearch />
          <input
            type="search"
            placeholder="Search exercise, category, notes or date..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search records"
          />
        </div>
        <div className="form-field">
          <label htmlFor="history-date">Exact Date</label>
          <input
            id="history-date"
            type="date"
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label htmlFor="history-year">Year</label>
          <select
            id="history-year"
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
          >
            <option value="all">All years</option>
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="history-month">Month</label>
          <select
            id="history-month"
            value={monthFilter}
            onChange={(event) => setMonthFilter(event.target.value)}
          >
            <option value="all">All months</option>
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-field">
          <label htmlFor="history-sort">Sort by Date</label>
          <select
            id="history-sort"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={groupByDate}
            onChange={(event) => setGroupByDate(event.target.checked)}
          />
          Group by date
        </label>
      </section>

      {filtered.length === 0 ? (
        <section className="card empty-card">
          <h3>No matching records</h3>
          <p className="muted">
            {exercises.length === 0
              ? 'Start by adding your first exercise on the Add Exercise page.'
              : 'Try changing your search or filters.'}
          </p>
        </section>
      ) : (
        <div className="history-groups">
          {grouped.map((group, index) => (
            <section key={group.date || `flat-${index}`} className="card history-group">
              {group.date && (
                <div className="card__head">
                  <h3>{formatDisplayDate(group.date)}</h3>
                  <span className="badge badge--green">
                    {group.records.length} {group.records.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              )}
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Exercise</th>
                      <th>Category</th>
                      <th>Amount</th>
                      <th>Est. kcal</th>
                      <th>Notes</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.records.map((record) => (
                      <tr key={record.id}>
                        <td>{record.date}</td>
                        <td>
                          <strong>{record.name}</strong>
                        </td>
                        <td>{record.category}</td>
                        <td>
                          <span className="badge badge--green">
                            {formatAmount(record.value, record.unit)}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge--orange">
                            ≈ {formatCalories(estimateRecordCalories(record, calorieOptions))}
                          </span>
                        </td>
                        <td className="notes-cell">{record.notes || '—'}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="icon-text-btn"
                              onClick={() => navigate(`/add?edit=${record.id}`)}
                            >
                              <FiEdit2 /> Edit
                            </button>
                            <button
                              type="button"
                              className="icon-text-btn icon-text-btn--danger"
                              onClick={() => deleteExerciseRecord(record.id)}
                            >
                              <FiTrash2 /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
