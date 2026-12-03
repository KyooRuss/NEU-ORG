import { GraduationCap, Search, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'

import ConfirmDialog from '../components/ConfirmDialog'
import FilterMenu, { FilterOption, FilterSection } from '../components/FilterMenu'
import IconButton from '../components/IconButton'
import { StatusRow } from '../components/OrganizationsOverview'
import ProfessorFormModal from '../components/ProfessorFormModal'
import StatusSwitch from '../components/StatusSwitch'
import { COLLEGES } from '../lib/organizations'
import {
  ACCOUNT_STATUS_LABELS,
  type AccountStatus,
  archiveStudent,
  fetchStudents,
  setStudentStatus,
  type Student,
  usingSampleStudents,
  YEAR_LEVELS,
} from '../lib/students'

type Filters = { status: AccountStatus | ''; yearLevel: string; department: string }

const NO_FILTERS: Filters = { status: '', yearLevel: '', department: '' }

const fieldClass =
  'rounded-full bg-field py-2 text-sm text-zinc-800 outline-none focus:ring-2 focus:ring-brand-blue/40'

export default function StudentsPage() {
  const [students, setStudents] = useState<Student[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  // The student whose account is about to be suspended or reactivated.
  const [toggling, setToggling] = useState<Student | null>(null)
  // The student about to be moved to Trash.
  const [deleting, setDeleting] = useState<Student | null>(null)
  // The account about to be marked as a professor.
  const [marking, setMarking] = useState<Student | null>(null)
  const [sample, setSample] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchStudents()
      .then((loaded) => {
        if (cancelled) return
        setStudents(loaded)
        setSample(usingSampleStudents())
        setLoadError(null)
      })
      .catch((error: Error) => {
        if (!cancelled) setLoadError(error.message)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const search = query.trim().toLowerCase()
  const shown = (students ?? []).filter(
    (student) =>
      (!search ||
        [student.student_no ?? '', student.name, student.email].some((text) =>
          text.toLowerCase().includes(search),
        )) &&
      (!filters.status || student.status === filters.status) &&
      (!filters.yearLevel || student.year_level === Number(filters.yearLevel)) &&
      (!filters.department || student.department === filters.department),
  )
  const filtering = !!filters.status || !!filters.yearLevel || !!filters.department
  const narrowed = !!search || filtering

  return (
    <>
      <section className="rounded-xl bg-white shadow-sm ring-1 ring-zinc-200">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h1 className="font-semibold text-brand-navy">Students</h1>
            <p className="mt-1 text-sm text-zinc-500">
              Total Students: <span className="font-semibold text-brand-navy">{students?.length ?? '—'}</span>
            </p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <label className="relative min-w-64 flex-1 sm:w-96 sm:flex-none">
              <span className="sr-only">Search students</span>
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search name, student no. or email address"
                className={`w-full pr-4 pl-9 placeholder:text-zinc-500 ${fieldClass}`}
              />
            </label>
            {/* One pick per section; the menu stays open so both can be set. */}
            <FilterMenu label="Filter by department, year level or status" active={filtering}>
              <FilterSection title="Department / Course">
                <FilterOption
                  label="All Departments"
                  selected={!filters.department}
                  onSelect={() => setFilters({ ...filters, department: '' })}
                />
                {COLLEGES.map((college) => (
                  <FilterOption
                    key={college}
                    label={college}
                    selected={filters.department === college}
                    onSelect={() => setFilters({ ...filters, department: college })}
                  />
                ))}
              </FilterSection>
              <FilterSection title="Year Level">
                <FilterOption
                  label="All Year Levels"
                  selected={!filters.yearLevel}
                  onSelect={() => setFilters({ ...filters, yearLevel: '' })}
                />
                {YEAR_LEVELS.map((level) => (
                  <FilterOption
                    key={level}
                    label={`Year ${level}`}
                    selected={filters.yearLevel === String(level)}
                    onSelect={() => setFilters({ ...filters, yearLevel: String(level) })}
                  />
                ))}
              </FilterSection>
              <FilterSection title="Status">
                <FilterOption
                  label="All Statuses"
                  selected={!filters.status}
                  onSelect={() => setFilters({ ...filters, status: '' })}
                />
                {(Object.entries(ACCOUNT_STATUS_LABELS) as [AccountStatus, string][]).map(([status, label]) => (
                  <FilterOption
                    key={status}
                    label={label}
                    selected={filters.status === status}
                    onSelect={() => setFilters({ ...filters, status })}
                  />
                ))}
              </FilterSection>
            </FilterMenu>
          </div>
        </div>

        {sample && (
          <p className="mx-6 mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <strong className="font-semibold">Showing sample data.</strong> The student columns aren’t
            in Supabase yet, so changes here only last until you reload the page. Apply the student
            fields migration to save real data.
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-y border-zinc-200 bg-surface text-xs tracking-wide text-zinc-500 uppercase">
              <tr>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Student No.
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Name
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Department / Course
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Year Level
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Email Address
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Status
                </th>
                <th scope="col" className="px-6 py-3 text-center font-medium">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {shown.map((student) => (
                <tr key={student.id} className="transition hover:bg-surface/60">
                  <td className="px-6 py-4 text-center font-medium text-zinc-700 tabular-nums">
                    {student.student_no ?? '—'}
                  </td>
                  <td className="px-6 py-4 font-medium text-brand-navy">{student.name}</td>
                  <td className="px-6 py-4 text-center text-zinc-700">{student.department ?? '—'}</td>
                  <td className="px-6 py-4 text-center text-zinc-700">{student.year_level ?? '—'}</td>
                  <td className="px-6 py-4 text-center text-zinc-700">{student.email}</td>
                  <td className="px-6 py-4 text-center">
                    <StatusBadge status={student.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-2">
                      {/* On = Active. Off covers Suspended and Inactive; turning it on reactivates. */}
                      <StatusSwitch
                        on={student.status === 'active'}
                        label={`${student.status === 'active' ? 'Suspend' : 'Reactivate'} ${student.name}`}
                        onToggle={() => setToggling(student)}
                      />
                      <IconButton
                        icon={GraduationCap}
                        label={`Mark ${student.name} as a professor`}
                        colored
                        onClick={() => setMarking(student)}
                      />
                      <IconButton
                        icon={Trash2}
                        label={`Move ${student.name} to Trash`}
                        danger
                        colored
                        onClick={() => setDeleting(student)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              <StatusRow
                what="students"
                columns={7}
                loading={students === null && !loadError}
                error={loadError}
                onRetry={() => setReloadKey((key) => key + 1)}
                empty={
                  students !== null && shown.length === 0
                    ? narrowed
                      ? 'No students match your search or filters.'
                      : 'No students yet. Students show here once they sign up in the mobile app.'
                    : null
                }
              />
            </tbody>
          </table>
        </div>
      </section>

      {marking && (
        <ProfessorFormModal
          account={{ name: marking.name, email: marking.email }}
          onClose={() => setMarking(null)}
          onSaved={() => {
            // They're on the Professors page now; the Students list leaves professors out.
            setStudents((current) => current?.filter((student) => student.id !== marking.id) ?? null)
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Move to Trash?"
          message={`${deleting.name} (${deleting.email}) will be hidden from the Students list. You can restore them, or delete their account for good, from Trash.`}
          confirmLabel="Move to Trash"
          danger
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await archiveStudent(deleting.id)
            setStudents((current) => current?.filter((student) => student.id !== deleting.id) ?? null)
          }}
        />
      )}

      {toggling && (
        <ConfirmDialog
          {...(toggling.status === 'active'
            ? {
                title: 'Suspend student?',
                message: `${toggling.name}’s account will be marked Suspended. You can reactivate it anytime.`,
                confirmLabel: 'Suspend',
                danger: true,
              }
            : {
                title: 'Reactivate student?',
                message: `${toggling.name}’s account will be marked Active again.`,
                confirmLabel: 'Reactivate',
              })}
          onClose={() => setToggling(null)}
          onConfirm={async () => {
            const status: AccountStatus = toggling.status === 'active' ? 'suspended' : 'active'
            await setStudentStatus(toggling.id, status)
            setStudents(
              (current) =>
                current?.map((student) => (student.id === toggling.id ? { ...student, status } : student)) ?? null,
            )
          }}
        />
      )}
    </>
  )
}

const BADGE_STYLES: Record<AccountStatus, string> = {
  active: 'bg-green-50 text-green-700 ring-green-600/20',
  suspended: 'bg-red-50 text-red-700 ring-red-600/20',
  inactive: 'bg-zinc-100 text-zinc-600 ring-zinc-500/20',
}

// Also used by the Professors page.
export function StatusBadge({ status }: { status: AccountStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${BADGE_STYLES[status]}`}
    >
      {ACCOUNT_STATUS_LABELS[status]}
    </span>
  )
}
