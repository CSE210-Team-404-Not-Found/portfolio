import type { DidString } from '@atproto/lex'
import { useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { pdslsRecordUrl } from '../../atproto/pdsls.ts'
import { ShareButton } from '../../components/ShareButton.tsx'
import { Button } from '../../components/ui/Button.tsx'
import { Dialog } from '../../components/ui/Dialog.tsx'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageMessage } from '../../components/ui/PageMessage.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { PageAccents } from '../../components/PageAccents.tsx'
import { useDocumentTitle } from '../../components/useDocumentTitle.ts'
import { EditProfileForm } from './EditProfileForm.tsx'
import { ProfileClosing } from './ProfileClosing.tsx'
import { ProfileFooter } from './ProfileFooter.tsx'
import { ProfileHero } from './ProfileHero.tsx'
import { ProfileNav } from './ProfileNav.tsx'
import { SelectedWork } from './SelectedWork.tsx'
import type { ProfileFields } from '../../profile/profile-fields.ts'
import { usePortfolioProfile, type PortfolioProfile } from '../../profile/usePortfolioProfile.ts'
import { $nsid as profileCollection } from '../../lexicons/com/at-folio/profile.ts'
import { ProfileNotFoundError, useProfile, type Profile } from '../../profile/useProfile.ts'
import { useProjects } from '../../projects/useProjects.ts'
import { useSavePortfolioProfile } from '../../profile/useSavePortfolioProfile.ts'
import { useSaveProjectOrder } from '../../profile/useSaveProjectOrder.ts'
import { orderProjects } from '../../profile/project-order.ts'

// as wide as the project page, to fit the two-column hero and the project grid
const SHELL_CLASS = 'max-w-7xl py-8 md:px-10 lg:px-12'

// /profile/:handle
// anyone can see this page, you don't have to be signed in
export function ProfilePage() {
  const { handle } = useParams({ from: '/profile/$handle' })
  const { data: profile, error, isPending, refetch } = useProfile(handle)
  // needs their did so this one waits for the bluesky profile to load first
  const projects = useProjects(profile?.did)
  const portfolioQuery = usePortfolioProfile(profile?.did)
  const portfolio = portfolioQuery.data
  const saveOrder = useSaveProjectOrder(profile?.did, profile?.displayName || profile?.handle || handle)
  const auth = useAuth()
  const [editing, setEditing] = useState(false)
  // the tab's title: their name once it's here, or why there isn't one
  useDocumentTitle(
    profile ? nameOf(profile, portfolio) : error instanceof ProfileNotFoundError ? 'Profile not found' : undefined,
  )

  if (isPending) {
    return (
      <PageShell className={SHELL_CLASS}>
        <LoadingStatus className="py-12">Loading profile…</LoadingStatus>
      </PageShell>
    )
  }

  // handle doesn't belong to any account
  if (error instanceof ProfileNotFoundError) {
    return (
      <PageShell className={SHELL_CLASS}>
        <PageMessage className="py-12" title="Profile not found">
          There's no account with the handle @{handle}. Check the spelling and try again.
        </PageMessage>
      </PageShell>
    )
  }

  // anything else like bluesky's server being down
  if (error) {
    return (
      <PageShell className={SHELL_CLASS}>
        <div className="py-12">
          <PageMessage title="Couldn't load this profile">Something went wrong reaching the profile server.</PageMessage>
          <Button variant="secondary" className="mt-4" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      </PageShell>
    )
  }

  // bluesky gives back the handle the way it's actually spelled
  const shownHandle = profile.handle
  const name = nameOf(profile, portfolio)
  // same for the intro
  // portfolio is null when they haven't set one up so these fall back to bluesky
  const intro = portfolio?.description ?? profile.description

  // you can only edit your own page
  const isOwner = auth.status === 'signed-in' && auth.session.did === profile.did

  return (
    <PageShell className={`relative isolate ${SHELL_CLASS}`}>
      <PageAccents />
      <ProfileNav
        name={name}
        // only once there's a saved record to look at
        recordUrl={portfolio ? pdslsRecordUrl(profile.did, profileCollection, 'self') : undefined}
      />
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
        actions={
          <>
            {/* a nudge until they've set up their portfolio profile */}
            {isOwner && portfolio === null && (
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Add a headline and an intro so visitors know what you do.
              </p>
            )}
            <div className="flex gap-2">
              <ShareButton title={name} />
              {isOwner && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Edit profile
                </Button>
              )}
            </div>
          </>
        }
      />
      {editing && (
        <Dialog title="Edit profile" onClose={() => setEditing(false)}>
          <EditProfile
            did={profile.did}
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
            onDone={() => setEditing(false)}
          />
        </Dialog>
      )}
      <SelectedWork
        key={profile.did}
        handle={shownHandle}
        subtitle={portfolio?.workSubtitle}
        projects={portfolioQuery.isPending ? undefined : projects.data && orderProjects(projects.data, portfolio?.projectOrder)}
        failed={projects.isError}
        isOwner={isOwner}
        onSaveOrder={isOwner && portfolioQuery.isSuccess ? saveOrder.mutateAsync : undefined}
      />
      <ProfileClosing handle={shownHandle} email={portfolio?.email} />
      <ProfileFooter name={name} />
    </PageShell>
  )
}

// the name from their portfolio first, then bluesky, then just the handle
function nameOf(profile: Profile, portfolio: PortfolioProfile | null | undefined) {
  return portfolio?.fullName || profile.displayName || profile.handle
}

// the form in the edit profile popup, saving to the signed in user's PDS
function EditProfile({ did, initial, onDone }: { did: DidString; initial: ProfileFields; onDone: () => void }) {
  const save = useSavePortfolioProfile(did)

  return (
    <EditProfileForm
      initial={initial}
      saving={save.isPending}
      failed={save.isError}
      onSave={(fields) => save.mutate(fields, { onSuccess: onDone })}
      onCancel={onDone}
    />
  )
}
