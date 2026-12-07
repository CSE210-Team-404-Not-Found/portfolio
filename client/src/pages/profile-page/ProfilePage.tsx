import { useParams } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { EditProfileForm } from './EditProfileForm.tsx'
import { ProfileClosing } from './ProfileClosing.tsx'
import { ProfileFooter } from './ProfileFooter.tsx'
import { ProfileHero } from './ProfileHero.tsx'
import { ProfileNav } from './ProfileNav.tsx'
import { SelectedWork } from './SelectedWork.tsx'
import { usePortfolioProfile } from '../../profile/usePortfolioProfile.ts'
import { ProfileNotFoundError, useProfile } from '../../profile/useProfile.ts'
import { useProjects } from '../../profile/useProjects.ts'
import { useSavePortfolioProfile } from '../../profile/useSavePortfolioProfile.ts'
import { orderProjects } from '../../profile/project-order.ts'
import { useSaveProjectOrder } from '../../profile/useSaveProjectOrder.ts'

// /profile/:handle
// anyone can see this page, you don't have to be signed in
export function ProfilePage() {
  const { handle } = useParams({ from: '/profile/$handle' })
  const { data: profile, error, isPending, refetch } = useProfile(handle)
  // needs their did so this one waits for the bluesky profile to load first
  const projects = useProjects(profile?.did)
  const portfolioQuery = usePortfolioProfile(profile?.did)
  const portfolio = portfolioQuery.data
  const auth = useAuth()
  const save = useSavePortfolioProfile(profile?.did)
  const saveOrder = useSaveProjectOrder(profile?.did, profile?.displayName || profile?.handle || handle)
  const [editing, setEditing] = useState(false)

  if (isPending) {
    return (
      <PageShell>
        <p role="status" className="py-12 text-neutral-600 dark:text-neutral-400">
          Loading profile…
        </p>
      </PageShell>
    )
  }

  // handle doesn't belong to any account
  if (error instanceof ProfileNotFoundError) {
    return (
      <PageShell>
        <div className="py-12">
          <h1 className="text-2xl font-semibold">Profile not found</h1>
          <p className="mt-2 text-neutral-600 dark:text-neutral-400">
            There's no account with the handle @{handle}. Check the spelling and try again.
          </p>
        </div>
      </PageShell>
    )
  }

  // anything else like bluesky's server being down
  if (error) {
    return (
      <PageShell>
        <div className="py-12">
          <h1 className="text-2xl font-semibold">Couldn't load this profile</h1>
          <p className="mt-2 text-neutral-600 dark:text-neutral-400">
            Something went wrong reaching the profile server.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-4 rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Try again
          </button>
        </div>
      </PageShell>
    )
  }

  // bluesky gives back the handle the way it's actually spelled
  const shownHandle = profile.handle ?? handle
  // use the name from their portfolio first then bluesky and then just the handle
  const name = portfolio?.fullName || profile.displayName || shownHandle
  // same for the intro
  // portfolio is null when they haven't set one up so these fall back to bluesky
  const intro = portfolio?.description ?? profile.description

  // you can only edit your own page
  const isOwner = auth.status === 'signed-in' && auth.session.did === profile.did

  return (
    <PageShell>
      <ProfileNav name={name} email={portfolio?.email} />
      {editing ? (
        <EditProfileForm
          // starts with what's showing now so the bluesky bio is there to edit if they have no intro yet
          initial={{
            fullName: name,
            jobTitle: portfolio?.jobTitle ?? '',
            headline: portfolio?.headline ?? '',
            tagline: portfolio?.tagline ?? '',
            availability: portfolio?.availability ?? '',
            description: intro ?? '',
            location: portfolio?.location ?? '',
            openTo: portfolio?.openTo ?? '',
            email: portfolio?.email ?? '',
            links: portfolio?.links ?? [],
            workSubtitle: portfolio?.workSubtitle ?? '',
          }}
          saving={save.isPending}
          failed={save.isError}
          onSave={(fields) => save.mutate(fields, { onSuccess: () => setEditing(false) })}
          onCancel={() => {
            save.reset()
            setEditing(false)
          }}
        />
      ) : (
        <>
          {isOwner && (
            <div className="flex justify-end pt-6">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                Edit profile
              </button>
            </div>
          )}
          <ProfileHero
            name={name}
            jobTitle={portfolio?.jobTitle}
            headline={portfolio?.headline}
            tagline={portfolio?.tagline}
            availability={portfolio?.availability}
            intro={intro}
            location={portfolio?.location}
            openTo={portfolio?.openTo}
            links={portfolio?.links}
            email={portfolio?.email}
          />
        </>
      )}
      <SelectedWork
        key={profile.did}
        handle={shownHandle}
        name={name}
        subtitle={portfolio?.workSubtitle}
        projects={projects.data && orderProjects(projects.data, portfolio?.projectOrder)}
        failed={projects.isError}
        isOwner={isOwner}
        onSaveOrder={isOwner && portfolioQuery.isSuccess ? saveOrder.mutateAsync : undefined}
      />
      <ProfileClosing handle={shownHandle} email={portfolio?.email} />
      <ProfileFooter name={name} />
    </PageShell>
  )
}

function PageShell({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
}
