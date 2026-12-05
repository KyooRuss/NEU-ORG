import { Search, UserMinus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import ConfirmDialog from '../components/ConfirmDialog'
import FilterMenu, { FilterOption, FilterSection } from '../components/FilterMenu'
import IconButton from '../components/IconButton'
import { StatusRow } from '../components/OrganizationsOverview'
import { fetchMembers, type Member, removeMember, usingSampleMembers } from '../lib/members'
import { fetchMyOrganizationIds } from '../lib/officers'
import { fetchOrganizationsByIds, type Organization } from '../lib/organizations'

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th']

type Filters = { department: string; yearLevel: string }

const NO_FILTERS: Filters = { department: '', yearLevel: '' }

const fieldClass =
  'rounded-full bg-field py-2 text-sm text-zinc-800 outline-none focus:ring-2 focus:ring-brand-blue/40'

// The officer's members: everyone accepted on the Recruitment page. Officers can
// search them and remove someone who left. An officer in several organizations
// picks which one.
export default function MembersPage({ profileId }: { profileId: string }) {
  const [orgs, setOrgs] = useState<Organization[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchMyOrganizationIds(profileId)
      .then(fetchOrganizationsByIds)
      .then((loaded) => {
        if (!cancelled) setOrgs(loaded)
      })
      .catch((caught: Error) => {
        if (!cancelled) setError(caught.message)
      })
    return () => {
      cancelled = true
    }
  }, [profileId])

  const org = orgs?.find((item) => item.id === selectedId) ?? orgs?.[0]

  return (
    <>
      {error ? (
        <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-zinc-200">
          <h1 className="font-semibold text-brand-navy">Members</h1>
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Could not load your organization: {error}
          </p>
        </section>
      ) : !orgs ? (
        <section className="rounded-xl bg-white p-6 text-center text-sm text-zinc-500 shadow-sm ring-1 ring-zinc-200">
          Loading members…
        </section>
      ) : !org ? (
        <section className="rounded-xl bg-white p-6 text-center shadow-sm ring-1 ring-zinc-200">
          <h1 className="font-semibold text-brand-navy">Members</h1>
          <p className="mt-2 text-sm text-zinc-500">You aren&apos;t assigned to an organization yet.</p>
        </section>
      ) : (
        <>
          {orgs.length > 1 && (
            <div role="tablist" aria-label="Your organizations" className="mb-4 flex flex-wrap gap-2">
              {orgs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={item.id === org.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`rounded-full px-4 py-1.5 text-sm transition ${
                    item.id === org.id
                      ? 'bg-brand-blue text-white'
                      : 'bg-white text-zinc-700 ring-1 ring-zinc-300 hover:bg-zinc-50'
                  }`}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}

          {/* A new key reloads the members when the officer switches organization. */}
          <Members key={org.id} org={org} />
        </>
      )}
    </>
  )
}

// One organization's members, shown in the same searchable table layout as the
// admin's Students and Professors pages.
function Members({ org }: { org: Organization }) {
  const [members, setMembers] = useState<Member[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [sample, setSample] = useState(false)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [reloadKey, setReloadKey] = useState(0)
  const [removing, setRemoving] = useState<Member | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchMembers(org.id)
      .then((loaded) => {
        if (cancelled) return
        setMembers(loaded)
        setSample(usingSampleMembers())
        setLoadError(null)
      })
      .catch((caught: Error) => {
        if (!cancelled) setLoadError(caught.message)
      })
    return () => {
      cancelled = true
    }
  }, [org.id, reloadKey])

  const departments = useMemo(
    () => [...new Set((members ?? []).map((member) => member.department).filter((value): value is string => !!value))].sort(),
    [members],
  )
  const years = useMemo(
    () => [...new Set((members ?? []).map((member) => member.year_level).filter((value): value is number => !!value))].sort(),
    [members],
  )
  const search = query.trim().toLowerCase()
  const visible = useMemo(
    () =>
      (members ?? []).filter(
        (member) =>
          (!search ||
            [member.name, member.email, member.student_no ?? ''].some((text) => text.toLowerCase().includes(search))) &&
          (!filters.department || member.department === filters.department) &&
          (!filters.yearLevel || member.year_level === Number(filters.yearLevel)),
      ),
    [members, search, filters],
  )
  const filtering = !!filters.department || !!filters.yearLevel
  const narrowed = !!search || filtering

  return (
    <section className="rounded-xl bg-white shadow-sm ring-1 ring-zinc-200">
      <div className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h1 className="font-semibold text-brand-navy">Members</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Total Members: <span className="font-semibold text-brand-navy">{members?.length ?? '—'}</span>
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">{org.name}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <label className="relative min-w-64 flex-1 sm:w-96 sm:flex-none">
            <span className="sr-only">Search members</span>
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search student no., name or email address"
              className={`w-full pr-4 pl-9 placeholder:text-zinc-500 ${fieldClass}`}
            />
          </label>
          <FilterMenu label="Filter by department or year level" active={filtering}>
            <FilterSection title="Department">
              <FilterOption
                label="All Departments"
                selected={!filters.department}
                onSelect={() => setFilters({ ...filters, department: '' })}
              />
              {departments.map((department) => (
                <FilterOption
                  key={department}
                  label={department}
                  selected={filters.department === department}
                  onSelect={() => setFilters({ ...filters, department })}
                />
              ))}
            </FilterSection>
            <FilterSection title="Year Level">
              <FilterOption
                label="All Year Levels"
                selected={!filters.yearLevel}
                onSelect={() => setFilters({ ...filters, yearLevel: '' })}
              />
              {years.map((year) => (
                <FilterOption
                  key={year}
                  label={`${ORDINALS[year - 1] ?? year} Year`}
                  selected={filters.yearLevel === String(year)}
                  onSelect={() => setFilters({ ...filters, yearLevel: String(year) })}
                />
              ))}
            </FilterSection>
          </FilterMenu>
        </div>
      </div>

      {sample && (
        <p className="mx-6 mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong className="font-semibold">No member data yet.</strong> Apply the recruitment migrations to load your members.
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead className="border-y border-zinc-200 bg-surface text-xs tracking-wide text-zinc-500 uppercase">
            <tr>
              <th scope="col" className="px-6 py-3 text-center font-medium">Student No.</th>
              <th scope="col" className="px-6 py-3 font-medium">Name</th>
              <th scope="col" className="px-6 py-3 text-center font-medium">Department</th>
              <th scope="col" className="px-6 py-3 text-center font-medium">Year Level</th>
              <th scope="col" className="px-6 py-3 text-center font-medium">Email Address</th>
              <th scope="col" className="px-6 py-3 text-center font-medium">Date Joined</th>
              <th scope="col" className="px-6 py-3 text-center font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {visible.map((member) => (
              <tr key={member.id} className="transition hover:bg-surface/60">
                <td className="px-6 py-4 text-center font-medium text-zinc-700 tabular-nums">{member.student_no ?? '—'}</td>
                <td className="px-6 py-4 font-medium text-brand-navy">{member.name}</td>
                <td className="px-6 py-4 text-center text-zinc-700">{member.department ?? '—'}</td>
                <td className="px-6 py-4 text-center text-zinc-700">
                  {member.year_level ? `${ORDINALS[member.year_level - 1] ?? member.year_level} Year` : '—'}
                </td>
                <td className="px-6 py-4 text-center text-zinc-700">{member.email}</td>
                <td className="px-6 py-4 text-center text-zinc-700">
                  {new Date(member.joined_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </td>
                <td className="px-6 py-4 text-center">
                  <div className="flex items-center justify-center">
                    <IconButton
                      icon={UserMinus}
                      label={`Remove ${member.name}`}
                      danger
                      colored
                      onClick={() => setRemoving(member)}
                    />
                  </div>
                </td>
              </tr>
            ))}
            <StatusRow
              what="members"
              columns={7}
              loading={members === null && !loadError}
              error={loadError}
              onRetry={() => setReloadKey((key) => key + 1)}
              empty={
                members !== null && visible.length === 0
                  ? narrowed
                    ? 'No members match your search or filters.'
                    : 'No members yet. Students you accept on the Recruitment page will appear here.'
                  : null
              }
            />
          </tbody>
        </table>
      </div>

      {removing && (
        <ConfirmDialog
          title="Remove member?"
          message={`${removing.name} will no longer be a member of ${org.name}. They can apply again the next time recruitment is open.`}
          confirmLabel="Remove"
          danger
          onConfirm={async () => {
            await removeMember(removing.id)
            setMembers((current) => current?.filter((item) => item.id !== removing.id) ?? null)
          }}
          onClose={() => setRemoving(null)}
        />
      )}
    </section>
  )
}
