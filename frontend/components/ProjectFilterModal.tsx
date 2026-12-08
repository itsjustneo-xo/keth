'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import { X } from 'lucide-react';
import Tooltip from './Tooltip';
import type { AppUser } from '@/lib/types';

export type ProjectFilterState = {
  projects: string[];
  statuses: string[];
  owners: string[];
  delegatedUsers: string[];
};

type ProjectFilterModalProps = {
  open: boolean;
  users: AppUser[];
  projects: {
    id: string;
    name: string;
  }[];
  appliedFilters: ProjectFilterState;
  onApply: (filters: ProjectFilterState) => void;
  onClose: () => void;
};

const PROJECT_STATUSES = ['Active', 'On Hold', 'Revoked', 'Completed'];

const selectStyles = {
  control: (base: any) => ({
    ...base,
    minHeight: 40,
    borderRadius: 8,
    borderColor: '#D8E1F0',
    boxShadow: 'none',
    backgroundColor: 'var(--select-bg)',

    '&:hover': {
      borderColor: '#243E7D',
    },
  }),

  menu: (base: any) => ({
    ...base,
    backgroundColor: 'var(--select-bg)',
    color: 'var(--select-text)',
  }),

  option: (base: any, state: any) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#00338d'
      : state.isFocused
        ? 'rgba(0,51,141,0.15)'
        : 'transparent',

    color: state.isSelected ? '#FFFFFF' : 'var(--select-text)',
  }),

  singleValue: (base: any) => ({
    ...base,
    color: 'var(--select-text)',
  }),

  input: (base: any) => ({
    ...base,
    color: 'var(--select-text)',
  }),

  placeholder: (base: any) => ({
    ...base,
    fontSize: 14,
    color: '#8A94A6',
  }),

  multiValue: (base: any) => ({
    ...base,
    backgroundColor: '#00338d',
    borderRadius: 6,
  }),

  multiValueLabel: (base: any) => ({
    ...base,
    color: 'white',
    fontSize: 12,
  }),

  multiValueRemove: (base: any) => ({
    ...base,
    color: 'white',

    ':hover': {
      backgroundColor: '#002266',
      color: 'white',
    },
  }),
};

export default function ProjectFilterModal({
  open,
  users,
  projects,
  appliedFilters,
  onApply,
  onClose,
}: ProjectFilterModalProps) {
  const [filters, setFilters] = useState<ProjectFilterState>(appliedFilters);

  useEffect(() => {
    setFilters(appliedFilters);
  }, [appliedFilters, open]);

  const statusOptions = useMemo(
    () =>
      PROJECT_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
    [],
  );

  const projectOptions = useMemo(
    () =>
      projects.map((project) => ({
        label: project.name,
        value: project.id,
      })),
    [projects],
  );

  // const userOptions = useMemo(
  //   () =>
  //     users.map((user) => ({
  //       label: user.name,
  //       value: user.id,
  //     })),
  //   [users]
  // );

  const userOptions = useMemo(
    () =>
      users
        .filter((user) => {
          const normalizedRole = (user.role || '')
            .toUpperCase()
            .replace(/[\s_-]/g, '');
          return normalizedRole !== 'SUPERADMIN';
        })
        .map((user) => ({
          label: user.name,
          value: user.id,
        })),
    [users],
  );

  const handleApply = () => {
    onApply(filters);
    onClose();
  };

  const handleReset = () => {
    const cleared: ProjectFilterState = {
      projects: [],
      statuses: [],
      owners: [],
      delegatedUsers: [],
    };

    setFilters(cleared);
    onApply(cleared);
    onClose();
  };

  return (
    <>
      {/* Overlay */}
      <div
        className={`fixed inset-0 z-40 ${
          open ? 'bg-black/30 backdrop-blur-[2px]' : 'pointer-events-none'
        }`}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        className={`fixed top-15 ${open ? 'right-0' : '-right-full'}
z-50
p-4
h-[calc(100vh-3.75rem)]
w-full
max-w-md
bg-white
dark:bg-neutral-800
border-l
border-slate-200
dark:border-gray-600
shadow-xl
flex
flex-col
transition-all`}
      >
        {/* Header */}
        <div className='p-4 border-b border-slate-200 dark:border-gray-600'>
          <div className='flex justify-between items-start'>
            <h2 className='text-2xl font-semibold text-[#00338d] dark:text-white'>
              Project Filters
            </h2>

            <Tooltip text='Close' classes='w-fit'>
              <button
                onClick={onClose}
                className='text-slate-600 dark:text-gray-300 cursor-pointer'
              >
                <X size={24} />
              </button>
            </Tooltip>
          </div>
        </div>

        {/* Body */}
        <div className='flex-1 flex flex-col gap-4 overflow-y-auto p-4'>
          <div>
            <label className='block mb-2 font-semibold text-[#00338d] dark:text-gray-200'>
              Projects
            </label>

            <Select
              instanceId='project-name-filter'
              isMulti
              isClearable
              styles={selectStyles}
              placeholder='All Projects'
              options={projectOptions}
              value={projectOptions.filter((item) =>
                filters.projects.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  projects: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          {/* Status */}
          <div>
            <label className='block mb-2 font-semibold text-[#00338d] dark:text-gray-200'>
              Status
            </label>

            <Select
              instanceId='project-status-filter'
              isMulti
              isClearable
              styles={selectStyles}
              placeholder='All Statuses'
              options={statusOptions}
              value={statusOptions.filter((item) =>
                filters.statuses.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  statuses: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>

          {/* Owners */}
          <div>
            <label className='block mb-2 font-semibold text-[#00338d] dark:text-gray-200 '>
              Owners
            </label>

            <Select
              instanceId='project-owner-filter'
              isMulti
              isClearable
              styles={selectStyles}
              placeholder='All Owners'
              options={userOptions}
              value={userOptions.filter((item) =>
                filters.owners.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  owners: opts?.map((o) => o.value) ?? [],
                }))
              }
              className='dark:border-slate-950'
            />
          </div>

          {/* Delegated To */}
          <div>
            <label className='block mb-2 font-semibold text-[#00338d] dark:text-gray-200'>
              Delegated To
            </label>

            <Select
              instanceId='project-delegated-filter'
              isMulti
              isClearable
              styles={selectStyles}
              placeholder='All Delegated Users'
              options={userOptions}
              value={userOptions.filter((item) =>
                filters.delegatedUsers.includes(item.value),
              )}
              onChange={(opts) =>
                setFilters((prev) => ({
                  ...prev,
                  delegatedUsers: opts?.map((o) => o.value) ?? [],
                }))
              }
            />
          </div>
        </div>

        {/* Footer */}
        <div className='px-6 py-5 border-t border-slate-200 dark:border-gray-600 flex gap-4'>
          <button
            onClick={handleReset}
            className='
cursor-pointer
flex-1
py-3
rounded
border
border-slate-400
dark:border-gray-600
bg-white
dark:bg-neutral-800
text-slate-500
dark:text-gray-300
font-semibold
hover:bg-slate-50
dark:hover:bg-gray-800
'
          >
            Reset
          </button>

          <button
            onClick={handleApply}
            className='
cursor-pointer
flex-1
py-3
rounded
bg-[#00338d]
hover:bg-[#002266]
font-semibold
text-white
'
          >
            Apply filters
          </button>
        </div>
      </div>
    </>
  );
}
