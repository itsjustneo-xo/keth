'use client';

import { useEffect, useState } from 'react';
import Breadcrumbs from '@/components/Breadcrumbs';
import DataTable from '@/components/DataTable';
import { callBackend, formatDate } from '@/lib/helpers';
import { mapTask } from '@/lib/api';
import { BackendTask } from '@/lib/api';
import type { Task } from '@/lib/types';
import Avatar from '@/components/Avatar';

export default function DelayedTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    async function load() {
      const { data } = await callBackend('tasks/delayed/');

      if (data.status) {
        // setTasks(
        //   (data.data || []).map(mapTask)
        // );
        setTasks(((data.data as BackendTask[]) || []).map(mapTask));
      }
    }

    load();
  }, []);

  const columns = [
    {
      key: 'title',
      label: 'Task',
    },
    {
      key: 'project_name',
      label: 'Project',
    },
    {
      key: 'startDate',
      label: 'Start Date',
      render: (value: unknown) => (
        <span>{formatDate(value ? String(value) : '')}</span>
      ),
    },
    {
      key: 'dueDate',
      label: 'End Date',
      render: (value: unknown) => (
        <span>{formatDate(value ? String(value) : '')}</span>
      ),
    },
    {
      key: 'closureDate',
      label: 'Completion Date',
      render: (value: unknown) => (
        <span>{formatDate(value ? String(value) : '')}</span>
      ),
    },
    {
      key: 'delayedDays',
      label: 'Delayed By (Days)',
      render: (value: unknown) => (
        <span
          className={
            Number(value) > 0 ? 'text-red-600 font-semibold' : 'text-green-600'
          }
        >
          {String(value)}
        </span>
      ),
    },
    {
      key: 'delayedByUsers',
      label: 'Delayed By Users',
      render: (value: unknown) => {
        if (!Array.isArray(value) || value.length === 0) return '-';
        return (
          <div className='flex -space-x-1.5 overflow-visible py-0.5'>
            {(value as string[]).map((name, idx) => (
              <div key={idx} title={name} className='relative'>
                <Avatar name={name} size='sm' />
              </div>
            ))}
          </div>
        );
      },
    },
  ];

  return (
    <div className='space-y-4'>
      <Breadcrumbs
        items={[
          {
            label: 'Dashboard',
            href: '/dashboard',
          },
          {
            label: 'Task Delayed',
          },
        ]}
      />

      <DataTable
        columns={columns}
        rows={tasks as unknown as Record<string, unknown>[]}
        currentPage={1}
        pageSize={tasks.length || 10}
        totalRecords={tasks.length}
        onPageChange={() => {}}
      />
    </div>
  );
}
