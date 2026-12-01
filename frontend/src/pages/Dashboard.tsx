import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { readingsApi } from '../services/api';
import { reportsApi } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import { Modal } from '../components/Modal';
import { Input, Select } from '../components/Input';
import { SLOTS, type Slot, type Reading, type DailyReport } from '../types';

export function Dashboard() {
  const { user } = useAuth();
  const [todayReadings, setTodayReadings] = useState<Reading[]>([]);
  const [dailyReport, setDailyReport] = useState<DailyReport | null>(null);
  const [recentReadings, setRecentReadings] = useState<Reading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({ date: '', slot: 'MORNING_FASTING' as Slot, value: '' });
  const [formErrors, setFormErrors] = useState<{ date?: string; slot?: string; value?: string; general?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const today = format(new Date(), 'yyyy-MM-dd');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [readingsRes, reportRes, recentRes] = await Promise.all([
        readingsApi.list({ date: today }),
        reportsApi.daily(today),
        readingsApi.list({ limit: 5, sortBy: 'createdAt', sortOrder: 'desc' }),
      ]);

      if (readingsRes.data.success) {
        setTodayReadings(readingsRes.data.data?.readings || []);
      }
      if (reportRes.data.success) {
        setDailyReport(reportRes.data.data ?? null);
      }
      if (recentRes.data.success) {
        setRecentReadings(recentRes.data.data?.readings || []);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const completedSlots = todayReadings.map((r) => r.slot);
  const remainingSlots = SLOTS.filter((s) => !completedSlots.includes(s.value));

  const report = dailyReport;
  const avg = report?.average ?? null;
  const low = report?.lowest ?? null;
  const high = report?.highest ?? null;

  // Format average to always show exactly one decimal place (e.g., 100.0 mg/dl)
  const formatAvg = (value: number | null | undefined) => {
    if (value === null || value === undefined) return '—';
    return `${Number(value).toFixed(1)} mg/dl`;
  };

  const validateForm = () => {
    const errors: typeof formErrors = {};
    if (!formData.date) errors.date = 'Date is required';
    else if (new Date(formData.date) > new Date(today)) errors.date = 'Date cannot be in the future';
    if (!formData.value) errors.value = 'Please enter a glucose value';
    else {
      const val = parseInt(formData.value, 10);
      if (isNaN(val) || val < 40 || val > 600) {
        errors.value = 'Value must be between 40 and 600 mg/dl';
      }
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await readingsApi.create({
        date: formData.date,
        slot: formData.slot,
        value: parseInt(formData.value, 10),
      });
      setIsModalOpen(false);
      setFormData({ date: '', slot: 'MORNING_FASTING', value: '' });
      fetchData();
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to add reading';
      if (message.includes('already have')) setFormErrors({ slot: message });
      else if (message.includes('4 readings')) setFormErrors({ general: message });
      else if (message.includes('future')) setFormErrors({ date: message });
      else setFormErrors({ general: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openModal = (presetDate = today, presetSlot?: Slot) => {
    setFormData({
      date: presetDate,
      slot: presetSlot || remainingSlots[0]?.value || 'MORNING_FASTING',
      value: '',
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const getSlotBadge = (slot: Slot) => {
    const badgeClasses: Record<Slot, string> = {
      MORNING_FASTING: 'badge-morning',
      AFTER_BREAKFAST: 'badge-breakfast',
      AFTER_LUNCH: 'badge-lunch',
      AFTER_DINNER: 'badge-dinner',
    };
    return badgeClasses[slot];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600">Welcome back, {user?.name}!</p>
        </div>
        <Button onClick={() => openModal()} variant="primary">
          Add Reading
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <div className="text-center">
            <p className="text-sm text-gray-500">Readings Today</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{todayReadings.length} / 4</p>
            <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-pink-600 transition-all"
                style={{ width: `${(todayReadings.length / 4) * 100}%` }}
              />
            </div>
          </div>
        </Card>

        <Card>
          <div className="text-center">
            <p className="text-sm text-gray-500">Today's Average</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {formatAvg(avg)}
            </p>
          </div>
        </Card>

        <Card>
          <div className="text-center">
            <p className="text-sm text-gray-500">Range</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">
              {low !== null && high !== null
                ? `${low} - ${high} mg/dl`
                : '—'}
            </p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Today's Readings" subtitle={format(new Date(), 'EEEE, MMMM d, yyyy')} />
          {todayReadings.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">No readings recorded today</p>
              <Button variant="outline" size="sm" onClick={() => openModal()}>
                Add First Reading
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {todayReadings.map((reading) => (
                <div key={reading.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className={`${getSlotBadge(reading.slot)}`}>{SLOTS.find(s => s.value === reading.slot)?.label}</span>
                    <span className="text-lg font-semibold text-gray-900">{reading.value} mg/dl</span>
                  </div>
                  <span className="text-sm text-gray-500">
                    {format(parseISO(reading.createdAt), 'h:mm a')}
                  </span>
                </div>
              ))}
              {remainingSlots.length > 0 && (
                <div className="pt-2 border-t border-gray-100">
                  <p className="text-sm text-gray-500 mb-2">Remaining slots:</p>
                  <div className="flex flex-wrap gap-2">
                    {remainingSlots.map((slot) => (
                      <Button
                        key={slot.value}
                        variant="outline"
                        size="sm"
                        onClick={() => openModal(today, slot.value)}
                      >
                        {slot.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Recent Readings" />
          {recentReadings.length === 0 ? (
            <div className="text-center py-8 text-gray-500">No readings yet</div>
          ) : (
            <div className="space-y-3">
              {recentReadings.map((reading) => (
                <div key={reading.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <span className={`${getSlotBadge(reading.slot)}`}>{SLOTS.find(s => s.value === reading.slot)?.label}</span>
                    <div>
                      <p className="font-medium text-gray-900">{reading.value} mg/dl</p>
                      <p className="text-xs text-gray-500">{format(parseISO(reading.date), 'MMM d, yyyy')}</p>
                    </div>
                  </div>
                  <span className="text-sm text-gray-500">
                    {format(parseISO(reading.createdAt), 'h:mm a')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Reading" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            error={formErrors.date}
            max={today}
            required
          />

          <Select
            label="Time Slot"
            options={SLOTS}
            value={formData.slot}
            onChange={(e) => setFormData({ ...formData, slot: e.target.value as Slot })}
            error={formErrors.slot}
            required
          />

          <Input
            label="Glucose Value (mg/dl)"
            type="number"
            value={formData.value}
            onChange={(e) => setFormData({ ...formData, value: e.target.value })}
            error={formErrors.value}
            placeholder="e.g., 100"
            min={40}
            max={600}
            required
          />

          {formErrors.general && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm" role="alert">
              {formErrors.general}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Save Reading
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}