'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter, usePathname } from 'next/navigation';
import Breadcrumbs from '@/components/Breadcrumbs';
import { callBackend } from '@/lib/helpers';
import { mapProject, BackendProject } from '@/lib/api';
import { useRole } from '@/lib/RoleContext';
import type { Project } from '@/lib/types';
import { ArrowLeft } from 'lucide-react';

export default function EditProjectPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ projectId: string }>();

  const { permissions } = useRole();

  const projectId = Array.isArray(params.projectId)
    ? params.projectId[0]
    : params.projectId;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [project, setProject] = useState<Project | null>(null);

  const [form, setForm] = useState({
    name: '',
    description: '',
  });

  const [formErrors, setFormErrors] = useState<{
    name?: boolean;
    description?: boolean;
  }>({});

  const [validationPopup, setValidationPopup] = useState<string | null>(null);

  useEffect(() => {
    async function loadProject() {
      const { data } = await callBackend(`projects/${projectId}/`);

      if (data.status) {
        const mappedProject = mapProject(data.data as BackendProject);

        setProject(mappedProject);

        setForm({
          name: mappedProject.name,
          description: mappedProject.description,
        });
      }

      setLoading(false);
    }

    void loadProject();
  }, [projectId]);

  if (!permissions.canUpdateProject) {
    return (
      <div className='p-6'>
        <h2 className='text-xl font-semibold text-red-600'>Access Denied</h2>
        <p>You do not have permission to edit projects.</p>
      </div>
    );
  }

  async function saveProject() {
    const errors: {
      name?: boolean;
      description?: boolean;
    } = {};

    const missing: string[] = [];

    if (!form.name.trim()) {
      errors.name = true;
      missing.push('Project Name');
    }

    if (!form.description.trim()) {
      errors.description = true;
      missing.push('Description');
    }

    if (missing.length > 0) {
      setFormErrors(errors);

      setValidationPopup(
        `The following fields are mandatory and cannot be blank: ${missing.join(
          ', ',
        )}`,
      );

      return;
    }

    setFormErrors({});
    setSaving(true);

    try {
      const { data } = await callBackend(`projects/${projectId}/`, 'PATCH', {
        name: form.name.trim(),
        description: form.description.trim(),
      });

      if (data.status) {
        router.push('/projects');
      } else {
        setValidationPopup(data.error || 'Failed to update project.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className='p-6'>Loading project...</div>;
  }

  return (
    <div className='space-y-6'>
      <Breadcrumbs
        items={[
          {
            label: 'Dashboard',
            href: '/dashboard',
          },
          {
            label: 'Projects',
            href: '/projects',
          },
          {
            label: project?.name || 'Edit Project',
          },
        ]}
      />

      <div className='flex items-center gap-3'>
        <h1 className='text-2xl font-bold text-slate-800 dark:text-slate-100'>
          Edit Project
        </h1>
      </div>

      <div className='bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6'>
        <div className='grid grid-cols-1 gap-5'>
          <div>
            <label className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1'>
              Project Name
              <span className='text-red-500 ml-1'>*</span>
            </label>

            <input
              value={form.name}
              onChange={(e) => {
                setForm((prev) => ({
                  ...prev,
                  name: e.target.value,
                }));

                setFormErrors((prev) => ({
                  ...prev,
                  name: false,
                }));
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500
                ${
                  formErrors.name
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                }`}
            />
          </div>

          <div>
            <label className='block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1'>
              Description
              <span className='text-red-500 ml-1'>*</span>
            </label>

            <textarea
              rows={5}
              value={form.description}
              onChange={(e) => {
                setForm((prev) => ({
                  ...prev,
                  description: e.target.value,
                }));

                setFormErrors((prev) => ({
                  ...prev,
                  description: false,
                }));
              }}
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#00338d] dark:focus:ring-blue-500
                ${
                  formErrors.description
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100'
                }`}
            />
          </div>

          <div className='flex justify-end gap-3 pt-4'>
            <button
              onClick={() => router.push('/projects')}
              className='px-5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer'
            >
              Cancel
            </button>

            <button
              onClick={() => void saveProject()}
              disabled={saving}
              className='px-5 py-2 rounded-lg bg-[#00338d] text-white font-semibold hover:bg-[#002266] cursor-pointer disabled:opacity-50'
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>

      {validationPopup && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4'>
          <div className='bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-sm p-6'>
            <h3 className='font-bold text-red-600 mb-2'>Validation Error</h3>

            <p className='text-sm text-slate-700 dark:text-slate-300 mb-4'>
              {validationPopup}
            </p>

            <button
              onClick={() => setValidationPopup(null)}
              className='w-full bg-[#00338d] text-white font-semibold py-2 rounded-lg hover:bg-[#002266] cursor-pointer'
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
