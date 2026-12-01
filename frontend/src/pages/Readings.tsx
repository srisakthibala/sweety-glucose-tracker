import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { readingsApi } from '../services/api';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Input, Select } from '../components/Input';
import { Modal, ConfirmModal } from '../components/Modal';
import { SLOTS, type Slot, type Reading } from '../types';

export function Readings() {
  const [readings, setReadings] = useState<Reading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [filterDate, setFilterDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'createdAt' | 'value'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<Reading | null>(null);
  const [formData, setFormData] = useState({ date: '', slot: 'MORNING_FASTING' as Slot, value: '' });
  const [formErrors, setFormErrors] = useState<{ date?: string; slot?: string; value?: string; general?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<Reading | null>(null);

  useEffect(() => {
    fetchReadings();
  }, [pagination.page, filterDate, sortBy, sortOrder]);

  const fetchReadings = async () => {
    setIsLoading(true);
    try {
      const res = await readingsApi.list({
        date: filterDate || undefined,
        page: pagination.page,
        limit: pagination.limit,
        sortBy,
        sortOrder,
      });
      if (res.data.success) {
        setReadings(res.data.data?.readings || []);
        setPagination(res.data.data?.pagination || pagination);
      }
    } catch (error) {
      console.error('Failed to fetch readings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSort = (field: 'date' | 'createdAt' | 'value') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const validateForm = () => {
    const errors: typeof formErrors = {};
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    if (!formData.date) errors.date = 'Date is required';
    else if (formData.date > todayStr) errors.date = 'Date cannot be in the future';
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
      if (editingReading) {
        await readingsApi.update(editingReading.id, {
          date: formData.date,
          slot: formData.slot,
          value: parseInt(formData.value, 10),
        });
      } else {
        await readingsApi.create({
          date: formData.date,
          slot: formData.slot,
          value: parseInt(formData.value, 10),
        });
      }
      setIsModalOpen(false);
      setEditingReading(null);
      setFormData({ date: '', slot: 'MORNING_FASTING', value: '' });
      fetchReadings();
    } catch (err: any) {
      const message = err.response?.data?.message || 'Failed to save reading';
      if (message.includes('already have')) setFormErrors({ slot: message });
      else if (message.includes('4 readings')) setFormErrors({ general: message });
      else if (message.includes('future')) setFormErrors({ date: message });
      else setFormErrors({ general: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAddModal = () => {
    setEditingReading(null);
    setFormData({ date: format(new Date(), 'yyyy-MM-dd'), slot: 'MORNING_FASTING', value: '' });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (reading: Reading) => {
    setEditingReading(reading);
    setFormData({
      date: format(parseISO(reading.date), 'yyyy-MM-dd'),
      slot: reading.slot,
      value: String(reading.value),
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleDelete = async (reading: Reading) => {
    try {
      await readingsApi.delete(reading.id);
      fetchReadings();
    } catch (error) {
      console.error('Failed to delete reading:', error);
    }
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

  const sortIcons: Record<string, React.ReactNode> = {
    'date-asc': <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>,
    'date-desc': <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>,
    'value-asc': <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" /></svg>,
    'value-desc': <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>,
  };

  const SortableHeader = ({ label, field }: { label: string; field: 'date' | 'value' }) => (
    <button
      onClick={() => handleSort(field)}
      className="flex items-center gap-1 px-4 py-3 text-left text-sm font-medium text-gray-500 hover:text-gray-700"
    >
      {label}
      {sortBy === field && sortIcons[`${field}-${sortOrder}`]}
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Readings History</h1>
          <p className="text-gray-600">View and manage your glucose readings</p>
        </div>
        <Button onClick={openAddModal} variant="primary">
          Add Reading
        </Button>
      </div>

      <Card padding="sm">
        <div className="flex flex-col sm:flex-row gap-4">
          <Input
            label="Filter by Date"
            type="date"
            value={filterDate}
            onChange={(e) => {
              setFilterDate(e.target.value);
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="w-full sm:w-64"
          />
          <div className="flex gap-2">
            <Select
              label="Sort By"
              options={[
                { value: 'date', label: 'Date' },
                { value: 'createdAt', label: 'Created' },
                { value: 'value', label: 'Value' },
              ]}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="w-40"
            />
            <Select
              label="Order"
              options={[
                { value: 'asc', label: 'Ascending' },
                { value: 'desc', label: 'Descending' },
              ]}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as any)}
              className="w-36"
            />
          </div>
        </div>
      </Card>

      <Card padding="none">
        {isLoading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pink-600 mx-auto" />
          </div>
        ) : readings.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-gray-500 mb-4">No readings found</p>
            <Button variant="outline" size="sm" onClick={openAddModal}>
              Add Your First Reading
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <SortableHeader label="Date" field="date" />
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Slot</th>
                    <SortableHeader label="Value (mg/dl)" field="value" />
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Created</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {readings.map((reading) => (
                    <tr key={reading.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {format(parseISO(reading.date), 'MMM d, yyyy')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`${getSlotBadge(reading.slot)}`}>
                          {SLOTS.find(s => s.value === reading.slot)?.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {reading.value}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {format(parseISO(reading.createdAt), 'MMM d, h:mm a')}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEditModal(reading)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setDeleteConfirm(reading)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <p className="text-sm text-gray-500">
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                  {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                  {pagination.total} readings
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                    disabled={pagination.page === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                    disabled={pagination.page === pagination.totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => { setIsModalOpen(false); setEditingReading(null); }} title={editingReading ? 'Edit Reading' : 'Add Reading'} size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Date"
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            error={formErrors.date}
            max={format(new Date(), 'yyyy-MM-dd')}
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
            <Button type="button" variant="secondary" onClick={() => { setIsModalOpen(false); setEditingReading(null); }}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {editingReading ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={() => { handleDelete(deleteConfirm!); setDeleteConfirm(null); }}
        title="Delete Reading"
        message={`Are you sure you want to delete this reading? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
    </div>
  );
}