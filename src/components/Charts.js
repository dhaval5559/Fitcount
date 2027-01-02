import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  getDailyCalorieSeries,
  getDailySeries,
  getDistributionSeries,
  getMonthlyCalorieSeries,
  getMonthlySeries,
} from '../utils/calculations';

const COLORS = ['#22C55E', '#3B82F6', '#A855F7', '#F59E0B', '#14B8A6', '#EC4899', '#6366F1'];

function getPalette(theme) {
  const dark = theme === 'dark';
  return {
    grid: dark ? '#2A3341' : '#E2E8F0',
    axis: dark ? '#94A3B8' : '#64748B',
    tooltipBg: dark ? '#1C222C' : '#FFFFFF',
    tooltipBorder: dark ? '#313B49' : '#E2E8F0',
    tooltipText: dark ? '#F1F5F9' : '#0F172A',
    green: '#22C55E',
    blue: '#3B82F6',
    purple: '#A855F7',
    orange: '#F59E0B',
  };
}

function tooltipStyle(palette) {
  return {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: '10px',
    color: palette.tooltipText,
    fontSize: '12px',
    boxShadow: '0 12px 30px rgba(0,0,0,0.18)',
  };
}

export function ChartCard({ title, subtitle, children, className = '' }) {
  return (
    <section className={`card chart-card ${className}`}>
      <div className="chart-card__head">
        <h3>{title}</h3>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="chart-card__body">{children}</div>
    </section>
  );
}

// Daily chart for any exercise filter (defaults to all Push-ups in Reps).
export function DailyExerciseChart({ exercises, year, month, theme, filter, title, subtitle }) {
  const palette = getPalette(theme);
  const unit = filter?.unit || 'Reps';
  const data = getDailySeries(exercises, year, month, filter);
  return (
    <ChartCard
      title={title || 'Daily Push-ups'}
      subtitle={subtitle || `Reps per day · ${unit}`}
    >
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="day" stroke={palette.axis} tick={{ fontSize: 11 }} interval={2} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: palette.grid, opacity: 0.35 }}
            contentStyle={tooltipStyle(palette)}
            formatter={(value) => [`${value} ${unit}`, 'Total']}
            labelFormatter={(label) => `Day ${label}`}
          />
          <Bar dataKey="value" name={`Total (${unit})`} fill={palette.green} radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Monthly comparison of Push-ups, Pull-ups and Squats (all in Reps).
export function MonthlyComparisonChart({ exercises, year, month, theme }) {
  const palette = getPalette(theme);
  const pushups = getMonthlySeries(exercises, year, month, 5, {
    category: 'Push-ups',
    unit: 'Reps',
  });
  const pullups = getMonthlySeries(exercises, year, month, 5, {
    category: 'Pull-ups',
    unit: 'Reps',
  });
  const squats = getMonthlySeries(exercises, year, month, 5, {
    category: 'Squats',
    unit: 'Reps',
  });
  const data = pushups.map((point, index) => ({
    label: point.label,
    'Push-ups': point.value,
    'Pull-ups': pullups[index].value,
    Squats: squats[index].value,
  }));

  return (
    <ChartCard
      title="Monthly Push-ups, Pull-ups & Squats"
      subtitle="Combined category totals · Reps per month"
    >
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 11 }} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: palette.grid, opacity: 0.35 }}
            contentStyle={tooltipStyle(palette)}
            formatter={(value, name) => [`${value} Reps`, name]}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="Push-ups" fill={palette.green} radius={[4, 4, 0, 0]} />
          <Bar dataKey="Pull-ups" fill={palette.blue} radius={[4, 4, 0, 0]} />
          <Bar dataKey="Squats" fill={palette.purple} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Running / Walking / Cycling distance per day (KM only).
export function DistanceChart({ exercises, year, month, theme, name = 'Running', color = 'blue' }) {
  const palette = getPalette(theme);
  const data = getDailySeries(exercises, year, month, { name, unit: 'KM' });
  const stroke = color === 'green' ? palette.green : palette.blue;
  return (
    <ChartCard title={`${name} Distance`} subtitle="Kilometres per day (KM)">
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={`grad-${name}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={stroke} stopOpacity={0.35} />
              <stop offset="95%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="day" stroke={palette.axis} tick={{ fontSize: 11 }} interval={2} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={tooltipStyle(palette)}
            formatter={(value) => [`${value} KM`, name]}
            labelFormatter={(label) => `Day ${label}`}
          />
          <Area
            type="monotone"
            dataKey="value"
            name={`${name} (KM)`}
            stroke={stroke}
            strokeWidth={2.5}
            fill={`url(#grad-${name})`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Category distribution split by unit so unlike measurements are separate slices.
export function DistributionChart({ exercises, year, month, theme, customExercises }) {
  const palette = getPalette(theme);
  const data = getDistributionSeries(exercises, year, month, customExercises);
  return (
    <ChartCard
      title="Exercise Distribution"
      subtitle="Selected month · Grouped by category and unit (never mixed)"
    >
      {data.length === 0 ? (
        <div className="empty-chart">No exercise data for this month yet.</div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={96}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={tooltipStyle(palette)}
              formatter={(value, name) => {
                const unit = data.find((d) => d.name === name)?.unit || '';
                return [`${value} ${unit}`, name];
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

// Monthly activity trends: active workout days and selected unit total.
export function ActivityTrendChart({ exercises, year, month, theme, unit = 'Reps' }) {
  const palette = getPalette(theme);
  const series = getMonthlySeries(exercises, year, month, 5, { unit });
  return (
    <ChartCard
      title="Monthly Activity Trends"
      subtitle={`Active workout days & total ${unit} per month`}
    >
      <ResponsiveContainer width="100%" height={270}>
        <BarChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
          <YAxis yAxisId="days" stroke={palette.axis} tick={{ fontSize: 11 }} allowDecimals={false} />
          <YAxis
            yAxisId="total"
            orientation="right"
            stroke={palette.axis}
            tick={{ fontSize: 11 }}
          />
          <Tooltip
            cursor={{ fill: palette.grid, opacity: 0.35 }}
            contentStyle={tooltipStyle(palette)}
            formatter={(value, name) =>
              name === 'Active Days' ? [`${value} days`, name] : [`${value} ${unit}`, name]
            }
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar yAxisId="days" dataKey="activeDays" name="Active Days" fill={palette.blue} radius={[4, 4, 0, 0]} />
          <Bar yAxisId="total" dataKey="value" name={`Total (${unit})`} fill={palette.green} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Goal completion percentages for the selected month / day.
export function GoalProgressChart({ progressItems, theme }) {
  const palette = getPalette(theme);
  const data = progressItems.map((item) => ({
    name: item.goal.name.length > 18 ? `${item.goal.name.slice(0, 17)}…` : item.goal.name,
    percent: item.rawPercent,
    unit: item.goal.unit,
  }));

  return (
    <ChartCard title="Goal Progress" subtitle="Completion percentage per goal (100% = target reached)">
      {data.length === 0 ? (
        <div className="empty-chart">No goals created yet. Add one on the Goals page.</div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(220, data.length * 48)}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 8, right: 24, left: 12, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} horizontal={false} />
            <XAxis type="number" domain={[0, 'dataMax + 10']} stroke={palette.axis} tick={{ fontSize: 11 }} unit="%" />
            <YAxis type="category" dataKey="name" width={130} stroke={palette.axis} tick={{ fontSize: 11 }} />
            <Tooltip
              cursor={{ fill: palette.grid, opacity: 0.35 }}
              contentStyle={tooltipStyle(palette)}
              formatter={(value) => [`${value}%`, 'Completed']}
            />
            <ReferenceLine x={100} stroke={palette.green} strokeDasharray="4 4" />
            <Bar dataKey="percent" name="Progress" radius={[0, 5, 5, 0]}>
              {data.map((entry, index) => (
                <Cell
                  key={entry.name}
                  fill={entry.percent >= 100 ? palette.green : COLORS[index % COLORS.length]}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

// Estimated calorie burn per day in the selected month (kcal only).
export function DailyCalorieChart({ exercises, year, month, theme, options = {} }) {
  const palette = getPalette(theme);
  const data = getDailyCalorieSeries(exercises, year, month, options);
  return (
    <ChartCard
      title="Daily Estimated Burn"
      subtitle="Estimated kcal burned per day · MET × weight × duration"
    >
      <ResponsiveContainer width="100%" height={250}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="grad-calories" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={palette.orange} stopOpacity={0.35} />
              <stop offset="95%" stopColor={palette.orange} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="day" stroke={palette.axis} tick={{ fontSize: 11 }} interval={2} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 11 }} />
          <Tooltip
            contentStyle={tooltipStyle(palette)}
            formatter={(value) => [`${value} kcal`, 'Estimated burn']}
            labelFormatter={(label) => `Day ${label}`}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Estimated Burn (kcal)"
            stroke={palette.orange}
            strokeWidth={2.5}
            fill="url(#grad-calories)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Monthly estimated calorie burn trend (kcal only).
export function MonthlyCalorieChart({ exercises, year, month, theme, options = {} }) {
  const palette = getPalette(theme);
  const data = getMonthlyCalorieSeries(exercises, year, month, options, 5);
  return (
    <ChartCard title="Monthly Calorie Burn" subtitle="Estimated kcal burned per month">
      <ResponsiveContainer width="100%" height={250}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
          <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 11 }} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 11 }} />
          <Tooltip
            cursor={{ fill: palette.grid, opacity: 0.35 }}
            contentStyle={tooltipStyle(palette)}
            formatter={(value) => [`${value} kcal`, 'Estimated burn']}
          />
          <Bar dataKey="value" name="Estimated Burn (kcal)" fill={palette.orange} radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

// Small month-over-month line used on the dashboard.
export function MiniTrendChart({ exercises, year, month, theme }) {
  const palette = getPalette(theme);
  const data = getMonthlySeries(exercises, year, month, 5, {
    category: 'Push-ups',
    unit: 'Reps',
  });
  return (
    <div className="mini-trend-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 6, right: 6, left: -26, bottom: 0 }}>
          <defs>
            <linearGradient id="mini-trend" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={palette.green} stopOpacity={0.35} />
              <stop offset="95%" stopColor={palette.green} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="label" stroke={palette.axis} tick={{ fontSize: 10 }} />
          <YAxis stroke={palette.axis} tick={{ fontSize: 10 }} allowDecimals={false} />
          <Tooltip
            contentStyle={tooltipStyle(palette)}
            formatter={(value) => [`${value} Reps`, 'Push-ups']}
          />
          <Area
            type="monotone"
            dataKey="value"
            name="Push-ups"
            stroke={palette.green}
            strokeWidth={2.5}
            fill="url(#mini-trend)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
