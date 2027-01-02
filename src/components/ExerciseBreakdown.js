import React from 'react';
import { CATEGORIES, formatCalories, getAllExercises } from '../utils/exerciseData';
import { estimateRecordCalories } from '../utils/calculations';

// Displays combined category totals (grouped by unit) and individual exercise
// totals plus estimated calories. Units are never mixed: each category row is
// labelled with its unit.
export default function ExerciseBreakdown({
  summary,
  customExercises = [],
  calorieOptions = {},
  showAll = true,
  title = 'Exercise Breakdown',
}) {
  const estimatedCalories = (records) =>
    Math.round(
      (records || []).reduce(
        (sum, record) => sum + estimateRecordCalories(record, calorieOptions),
        0
      ) * 10
    ) / 10;
  const allExercises = getAllExercises(customExercises);
  const recordedKeys = Object.keys(summary.byExercise);

  return (
    <section className="card breakdown">
      <div className="card__head">
        <h3>{title}</h3>
        <span className="muted">Grouped by category &amp; unit</span>
      </div>

      {summary.records.length === 0 && (
        <p className="muted empty-text breakdown__empty">
          No exercises logged for this period yet.
        </p>
      )}

      <div className="breakdown__categories">
        {CATEGORIES.map((category) => {
          const categoryUnits = Object.entries(summary.byCategory[category] || {});
          const hasCategoryData = categoryUnits.length > 0;
          const categoryExercises = allExercises.filter((item) => item.category === category);
          const visibleExercises = categoryExercises.filter(
            (item) =>
              showAll || recordedKeys.includes(`${item.name}__${item.unit}`)
          );
          // Include custom exercise records whose definition was later deleted.
          const extraRecorded = Object.values(summary.byExercise).filter(
            (entry) =>
              entry.category === category &&
              !categoryExercises.some(
                (def) => def.name === entry.name && def.unit === entry.unit
              )
          );

          return (
            <div
              key={category}
              className={`breakdown__category${hasCategoryData ? '' : ' breakdown__category--empty'}`}
            >
              <div className="breakdown__category-head">
                <h4>{category}</h4>
                <div className="breakdown__totals">
                  {categoryUnits.length === 0 ? (
                    <span className="muted">No records</span>
                  ) : (
                    <>
                      {categoryUnits.map(([unit, total]) => (
                        <span key={unit} className="badge badge--green">
                          Total {category}: {Number(total.toFixed(2))} {unit}
                        </span>
                      ))}
                      <span className="badge badge--orange">
                        ≈ {formatCalories(estimatedCalories(summary.records.filter((r) => r.category === category)))}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {visibleExercises.length === 0 && extraRecorded.length === 0 ? null : (
                <div className="breakdown__rows">
                  {visibleExercises.map((item) => {
                    const total = summary.byExercise[`${item.name}__${item.unit}`]?.total || 0;
                    const kcal = estimatedCalories(
                      summary.records.filter(
                        (record) => record.name === item.name && record.unit === item.unit
                      )
                    );
                    return (
                      <div
                        key={`${item.name}__${item.unit}`}
                        className={`breakdown__row${total > 0 ? '' : ' breakdown__row--empty'}`}
                      >
                        <span>
                          {item.name}
                          {item.custom && <span className="custom-tag">Custom</span>}
                        </span>
                        <span className="breakdown__values">
                          <strong className={total > 0 ? 'text-green' : 'muted'}>
                            {Number(total.toFixed(2))} {item.unit}
                          </strong>
                          {kcal > 0 && <small className="muted">≈ {formatCalories(kcal)}</small>}
                        </span>
                      </div>
                    );
                  })}
                  {extraRecorded.map((entry) => {
                    const kcal = estimatedCalories(
                      summary.records.filter(
                        (record) => record.name === entry.name && record.unit === entry.unit
                      )
                    );
                    return (
                      <div key={`${entry.name}__${entry.unit}`} className="breakdown__row">
                        <span>{entry.name}</span>
                        <span className="breakdown__values">
                          <strong className="text-green">
                            {Number(entry.total.toFixed(2))} {entry.unit}
                          </strong>
                          {kcal > 0 && <small className="muted">≈ {formatCalories(kcal)}</small>}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
