import { useState, useEffect } from 'react';
import { format, parseISO, startOfMonth } from 'date-fns';
import { reportsApi } from '../services/api';
import { Card, CardHeader } from '../components/Card';
import { Input } from '../components/Input';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import type { DailyReport, MonthReport } from '../types';

export function Reports() {
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [dailyReport, setDailyReport] = useState<DailyReport | null>(null);
  const [mtdReport, setMtdReport] = useState<MonthReport | null>(null);
  const [prevMonthReport, setPrevMonthReport] = useState<MonthReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchReports();
  }, [selectedDate]);

  const fetchReports = async () => {
    setIsLoading(true);
    try {
      const [dailyRes, mtdRes, prevRes] = await Promise.all([
        reportsApi.daily(selectedDate),
        reportsApi.monthToDate(selectedDate),
        reportsApi.previousMonth(selectedDate),
      ]);

      if (dailyRes.data.success) setDailyReport(dailyRes.data.data ?? null);
      if (mtdRes.data.success) setMtdReport(mtdRes.data.data ?? null);
      if (prevRes.data.success) setPrevMonthReport(prevRes.data.data ?? null);
    } catch (error) {
      console.error('Failed to fetch reports:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatStat = (value: number | null | undefined, suffix = 'mg/dl') => {
    if (value === null || value === undefined) return '—';
    // Always display exactly one decimal place (e.g., 100.0 mg/dl)
    return `${Number(value).toFixed(1)} ${suffix}`;
  };

  const chartData = dailyReport?.readings.map((r) => ({
    slot: r.slotLabel,
    value: r.value,
    time: r.slotLabel,
  })) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
          <p className="text-gray-600">View your glucose trends and statistics</p>
        </div>
        <Input
          label="Select Date"
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          max={format(new Date(), 'yyyy-MM-dd')}
          className="w-64"
        />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-4" />
              <div className="h-8 bg-gray-200 rounded w-1/2" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader title="Daily Report" subtitle={format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Highest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(dailyReport?.highest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Lowest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(dailyReport?.lowest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Average</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(dailyReport?.average)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Readings</p>
                  <p className="text-2xl font-bold text-gray-900">{dailyReport?.count || 0}</p>
                </div>
              </div>

              {dailyReport && dailyReport.readings.length > 0 && (
                <div className="mt-6">
                  <h4 className="text-sm font-medium text-gray-700 mb-3">Readings</h4>
                  <div className="space-y-2">
                    {dailyReport.readings.map((reading) => (
                      <div key={reading.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <span className="text-sm font-medium text-gray-900">{reading.slotLabel}</span>
                        <span className="text-lg font-bold text-gray-900">{reading.value} mg/dl</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {dailyReport && dailyReport.count === 0 && (
                <div className="mt-6 text-center text-gray-500">
                  No readings for this date
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Month to Date" subtitle={`${format(startOfMonth(parseISO(selectedDate)), 'MMMM yyyy')} - ${format(parseISO(selectedDate), 'MMM d')}`} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Highest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(mtdReport?.highest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Lowest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(mtdReport?.lowest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Average</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(mtdReport?.average)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Readings</p>
                  <p className="text-2xl font-bold text-gray-900">{mtdReport?.count || 0}</p>
                </div>
              </div>

              {mtdReport && mtdReport.count === 0 && (
                <div className="mt-6 text-center text-gray-500">
                  No readings this month
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Previous Month" subtitle={prevMonthReport ? `${format(parseISO(prevMonthReport.startDate), 'MMMM yyyy')}` : '—'} />
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Highest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(prevMonthReport?.highest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Lowest</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(prevMonthReport?.lowest)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Average</p>
                  <p className="text-2xl font-bold text-gray-900">{formatStat(prevMonthReport?.average)}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Readings</p>
                  <p className="text-2xl font-bold text-gray-900">{prevMonthReport?.count || 0}</p>
                </div>
              </div>

              {prevMonthReport && prevMonthReport.count === 0 && (
                <div className="mt-6 text-center text-gray-500">
                  No readings last month
                </div>
              )}
            </Card>
          </div>

          {dailyReport && dailyReport.readings.length > 0 && (
            <Card>
              <CardHeader title="Daily Glucose Trend" subtitle={format(parseISO(selectedDate), 'EEEE, MMMM d, yyyy')} />
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis dataKey="time" stroke="#6b7280" fontSize={12} />
                    <YAxis stroke="#6b7280" fontSize={12} domain={[0, 'dataMax + 20']} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#fff',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                      }}
                      labelFormatter={(label) => `Slot: ${label}`}
                      formatter={(value: number) => [`${value} mg/dl`, 'Glucose']}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#ec4899"
                      strokeWidth={2}
                      dot={{ fill: '#ec4899', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}