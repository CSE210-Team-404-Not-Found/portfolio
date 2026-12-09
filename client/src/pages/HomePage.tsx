import { type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../auth/auth-context.ts'
import { handleOrDid } from '../auth/handle.ts'

function PortfolioLink({ className, children }: { className: string; children: ReactNode }) {
  const auth = useAuth()

  if (auth.status !== 'signed-in') {
    return (
      <Link to="/login" className={className}>
        {children}
      </Link>
    )
  }

  const handle = handleOrDid(auth.session)

  return (
    <Link to="/profile/$handle" params={{ handle }} className={className}>
      {children}
    </Link>
  )
}

const featureCards = [
  {
    title: 'More than a grid.',
    body: 'Bring text, photography, audio, 3D models, and embeds into the same website.',
  },
  {
    title: 'Less distraction. More you.',
    body: 'Build your profile and arrange your projects in a warm, minimal space that lets your work speak.',
  },
  {
    title: 'One link. All your work.',
    body: 'Give every project a page of its own, then bring it all together in your public portfolio.',
  },
]

export function HomePage() {
  return (
    <main className="flex-1 text-body text-ink">
      {/* every block below has the same gap under it, pb-[clamp(2rem,4vw,4rem)], and no space of its own above */}
      <section className="isolate mx-auto w-full max-w-7xl px-4 md:px-10 lg:px-12 pt-[clamp(1rem,3vw,2rem)] pb-[clamp(2rem,4vw,4rem)]">
        <div className="relative grid items-start gap-[clamp(1.5rem,3vw,3rem)] pb-[clamp(1rem,3vw,2rem)] md:grid-cols-[3fr_2fr]">
          <img
            src="/page-accents/landing_cloud.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 left-[-4%] -z-10 w-[45%] select-none dark:hidden"
          />
          <img
            src="/page-accents/dark_mode/dark_landing_cloud.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 left-[-4%] -z-10 hidden w-[45%] select-none dark:block"
          />
          <div className="relative z-10 pt-[clamp(0.5rem,1.5vw,1.25rem)]">
            <p className="mb-[clamp(0.5rem,1.2vw,0.875rem)] text-label uppercase text-taupe">A space for everything you make</p>
            <h1 className="max-w-[38rem] text-[clamp(2.25rem,5.25vw,4.5rem)] leading-[0.95] tracking-[-0.055em]">
              Your projects.
              <br />
              Your portfolio. Yours.
            </h1>
          </div>
          <div className="relative z-10 md:pt-[clamp(2rem,5vw,4rem)] md:pl-[clamp(1rem,3vw,2.5rem)]">
            <h2 className="max-w-[21rem] text-[clamp(0.875rem,1.4vw,1.25rem)] leading-tight">
              Meet <span className="font-bold">ATFolio</span>. A portfolio maker built on AT Protocol, for all the things you do.
            </h2>
            <p className="mt-[clamp(0.5rem,1.2vw,0.875rem)] max-w-[21rem] text-[clamp(0.8rem,0.9vw,0.9rem)] leading-relaxed text-taupe">
              Sign in with <span className="font-bold">Bluesky</span>. Bring your work together. Keep your portfolio information in your own hands.
            </p>
          </div>
        </div>

        <div className="relative z-10 mb-[clamp(1rem,2vw,1.75rem)] flex flex-wrap items-center gap-[clamp(0.75rem,2vw,1.5rem)]">
          <PortfolioLink
            className="rounded-full bg-ink px-[clamp(0.875rem,1.5vw,1.25rem)] py-[clamp(0.4rem,0.65vw,0.55rem)] text-[clamp(0.8rem,0.85vw,0.875rem)] font-medium text-white hover:bg-ink/85 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
          >
            Create your portfolio ↗
          </PortfolioLink>
          <span className="text-label text-taupe">Yours by design. Powered by AT Protocol.</span>
        </div>

        <div className="mt-[clamp(3rem,3vw,5rem)] rounded-[clamp(0.75rem,2.3vw,1.25rem)] border-2 border-ink bg-surface px-[clamp(0.75rem,2.6vw,1.75rem)] py-[clamp(0.75rem,2.6vw,1.75rem)]">
          <div className="-mx-[clamp(0.75rem,2.6vw,1.75rem)] -mt-[clamp(0.75rem,2.6vw,1.75rem)] flex items-center justify-between rounded-t-[clamp(0.65rem,2vw,1.1rem)] border-b border-warm-gray bg-warm-gray px-[clamp(0.75rem,2vw,1.25rem)] py-[clamp(0.45rem,0.9vw,0.7rem)] text-[clamp(0.45rem,0.6vw,0.625rem)] text-taupe">
            <span>↗ johndoe.bsky.social / portfolio</span>
            <span>YOUR PROJECTS, IN ALL MEDIAS</span>
          </div>
          <div className="flex items-start justify-between pt-[clamp(0.75rem,2vw,1.25rem)]">
            <div>
              <p className="text-[clamp(0.65rem,0.9vw,0.8rem)] font-semibold">John Doe</p>
              <p className="mt-[clamp(0.4rem,0.8vw,0.65rem)] text-[clamp(0.4rem,0.55vw,0.6rem)] uppercase tracking-[0.14em] text-taupe">
                VIDEO GAME DESIGNER + DEVELOPER
              </p>
            </div>
            <div className="hidden gap-[clamp(0.75rem,2vw,1.5rem)] text-[clamp(0.5rem,0.65vw,0.65rem)] text-taupe md:flex">
              <span>Work</span><span>About</span><span>Let's talk ↗</span>
            </div>
          </div>
          <div className="mt-[clamp(1rem,2.5vw,1.75rem)] grid gap-[clamp(0.75rem,2vw,1.5rem)] md:grid-cols-[1.15fr_1fr_1fr]">
            <div>
              <h3 className="max-w-[80%] text-[clamp(24px,2vw,36px)] leading-[0.95] font-bold tracking-[-0.04em]">
                Good things
                <br />come in many
                <br />shapes.
              </h3>
              <p className="mt-[clamp(0.6rem,1.2vw,0.875rem)] text-[clamp(0.7rem,0.9vw,1rem)] leading-relaxed text-taupe">
                3D models, SFX, and little game loops.
                <br />A collection of my video game work.
              </p>
              <span className="mt-[clamp(0.75rem,1.6vw,1.25rem)] inline-block rounded-full border border-warm-gray px-[clamp(0.6rem,1.2vw,0.9rem)] py-[clamp(0.35rem,0.65vw,0.55rem)] text-[clamp(0.5rem,0.6vw,0.65rem)]">
                Open to work on new games ↗
              </span>
            </div>
            <div>
              <article className="aspect-[1.9] rounded-tl-[20px] rounded-br-[20px] rounded-tr-[5px] rounded-bl-[5px] border border-taupe bg-warm-gray p-[clamp(0.75rem,1.25vw,1.5rem)]">
                <div className="flex justify-between text-[clamp(7px,0.6vw,10px)] text-taupe/70"><span>[1]</span><span>↗</span></div>
                <p className="mt-3 max-w-[82%] text-[clamp(0.9rem,1.5vw,2rem)] leading-tight text-taupe">
                  The effects of customization on feelings of autonomy.
                </p>
              </article>
              <h4 className="mt-2 text-[clamp(10px,0.8vw,14px)] font-semibold">Exploring Customization + Autonomy</h4>
              <p className="mt-1 text-[clamp(7px,0.55vw,10px)] text-taupe">Blog post / 2026</p>
            </div>
            <div>
              <article className="aspect-[1.9] rounded-tl-[20px] rounded-br-[20px] rounded-tr-[5px] rounded-bl-[5px] border border-taupe bg-warm-gray p-[clamp(0.75rem,1.25vw,1.5rem)]">
                <div className="flex justify-between text-[clamp(7px,0.6vw,10px)] text-taupe/70"><span>[2]</span><span>↗</span></div>
                <img
                  src="page-accents/Sound%20waveform.svg"
                  alt=""
                  aria-hidden="true"
                  className="mx-auto mt-2 block h-[clamp(3.5rem,8vw,10rem)] w-full object-contain"
                />
              </article>
              <h4 className="mt-2 text-[clamp(10px,0.8vw,14px)] font-semibold">Serenity</h4>
              <p className="mt-1 text-[clamp(7px,0.55vw,10px)] text-taupe">Fantasy background music / 2026</p>
            </div>
          </div>
          <div className="mt-[clamp(1rem,2.5vw,1.75rem)] flex justify-between text-[clamp(0.55rem,0.7vw,0.7rem)] text-taupe">
            <span>A few things I've created.</span>
            <span>Made with ATFolio</span>
          </div>
        </div>
        <div className="flex justify-between gap-4 pt-[clamp(0.6rem,1vw,0.875rem)] text-[clamp(0.55rem,0.7vw,0.7rem)] text-taupe">
          <span className="uppercase">One portfolio. All your different projects.</span>
          <span>A little preview of what you can make ↗</span>
        </div>
      </section>

      <section id="possibilities" className="mx-auto w-full max-w-7xl px-4 md:px-10 lg:px-12 pb-[clamp(2rem,4vw,4rem)]">
        <div className="grid items-end gap-[clamp(1rem,3vw,2.5rem)] md:grid-cols-2">
          <div>
            <p className="mb-[clamp(0.75rem,1.5vw,1.25rem)] text-label uppercase text-taupe">Not working in just one format? Good.</p>
            <h2 className="text-heading leading-tight font-semibold tracking-[-0.03em]">Make room for it all.</h2>
          </div>
          <p className="mt-[clamp(0.75rem,2vw,1.5rem)] max-w-[19rem] text-body leading-relaxed text-taupe md:mt-0 md:ml-auto">
            A home for the finished pieces, the side quests, and everything in between.
          </p>
        </div>
        <div className="mt-[clamp(1.25rem,3vw,2rem)] grid gap-[clamp(0.6rem,1.5vw,1rem)] md:grid-cols-3">
          {featureCards.map((card, index) => (
            <article
              key={card.title}
              className={`min-h-[clamp(6.5rem,13vw,9.5rem)] rounded-tl-[clamp(0.75rem,2vw,1.25rem)] rounded-br-[clamp(0.75rem,2vw,1.25rem)] rounded-tr-[0.3rem] rounded-bl-[0.3rem] p-[clamp(0.875rem,1.5vw,1.5rem)] ${
                index === 1
                  ? 'border-2 border-ink bg-warm-gray'
                  : 'border-2 border-beige bg-taupe text-white dark:border-neutral-700 dark:bg-neutral-700'
              }`}
            >
              <p className={`text-[clamp(0.55rem,0.65vw,0.75rem)] uppercase ${index === 1 ? 'text-taupe' : 'text-white/75'}`}>
                {index === 0 ? '01 / Mix your media' : index === 1 ? '02 / Make it personal' : '03 / Share your world'}
              </p>
              <h3 className="mt-[clamp(0.5rem,1vw,0.875rem)] text-[clamp(0.95rem,1.1vw,1.25rem)] font-medium">{card.title}</h3>
              <p className={`mt-[clamp(0.4rem,0.75vw,0.65rem)] max-w-[32rem] text-[clamp(0.7rem,0.85vw,0.95rem)] leading-relaxed ${index === 1 ? 'text-taupe' : 'text-white/80'}`}>
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="protocol" className="mx-auto w-full max-w-7xl px-4 md:px-10 lg:px-12 pb-[clamp(2rem,4vw,4rem)]">
        <div className="grid items-center rounded-tl-[clamp(1rem,5vw,3.5rem)] rounded-br-[clamp(1rem,5vw,3.5rem)] rounded-tr-[0.3rem] rounded-bl-[0.3rem] border-2 border-ink bg-warm-gray md:grid-cols-[1.15fr_0.85fr]">
          <div className="p-[clamp(1.25rem,3.5vw,3rem)]">
            <p className="text-label uppercase tracking-[0.05em] text-taupe">Built on AT Protocol</p>
            <h2 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-heading leading-tight font-bold tracking-[-0.04em]">
              Your portfolio.
              <br />Not our property.
            </h2>
            <p className="mt-[clamp(1rem,2vw,1.5rem)] max-w-[25rem] text-body leading-relaxed">
              <strong>ATFolio</strong> is a portfolio maker hosted over <strong>ATP</strong> (AT Protocol), the open network behind <strong>Bluesky</strong>.
            </p>
            <p className="mt-[clamp(0.6rem,1.2vw,0.9rem)] max-w-[25rem] text-body text-taupe">
              Your profile and project information live in your personal data server (PDS), connected to your account.
              ATFolio is where you create and present it. You're the one who owns it.
            </p>
          </div>
          <div className="m-[clamp(0.75rem,2.5vw,2rem)] rounded-[clamp(0.75rem,2vw,1.25rem)] border-2 border-taupe bg-canvas p-[clamp(0.75rem,2vw,1.5rem)] md:ml-0">
            <div className="flex justify-between text-[0.5rem] uppercase text-taupe">
              <span>Your personal data server</span>
            </div>
            <h3 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-[clamp(0.9rem,1.2vw,1.125rem)] font-bold">A portfolio you own.</h3>
            <div className="mt-[clamp(0.75rem,1.5vw,1.25rem)] space-y-[clamp(0.4rem,0.75vw,0.65rem)] text-[clamp(0.65rem,0.8vw,0.8rem)]">
              <div className="rounded-md bg-warm-gray px-[clamp(0.6rem,1vw,0.9rem)] py-[clamp(0.45rem,0.75vw,0.65rem)]">
                <strong>Your identity</strong><br /><span className="text-taupe">Connected through Bluesky</span>
              </div>
              <div className="rounded-md bg-warm-gray px-[clamp(0.6rem,1vw,0.9rem)] py-[clamp(0.45rem,0.75vw,0.65rem)]">
                <strong>Your profile</strong><br /><span className="text-taupe">Your story on your account</span>
              </div>
              <div className="rounded-md bg-warm-gray px-[clamp(0.6rem,1vw,0.9rem)] py-[clamp(0.45rem,0.75vw,0.65rem)]">
                <strong>Your projects</strong><br /><span className="text-taupe">Portfolio information you control</span>
              </div>
            </div>
            <p className="mt-[clamp(0.6rem,1vw,0.875rem)] text-[clamp(0.5rem,0.65vw,0.65rem)] text-taupe">ATFolio brings it all into view.</p>
          </div>
        </div>
      </section>

      <section id="steps" className="mx-auto w-full max-w-7xl px-4 md:px-10 lg:px-12 pb-[clamp(2rem,4vw,4rem)]">
        <p className="text-label uppercase tracking-[0.05em] text-taupe">From “I make things” to “here they are”</p>
        <h2 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-heading tracking-[-0.03em]">A few easy steps to a space of your own.</h2>
        <div className="mt-[clamp(1.5rem,3vw,2.5rem)] grid gap-[clamp(1.5rem,4vw,3rem)] md:grid-cols-3">
          {[
            ['1', 'Start with Bluesky', 'Sign in through your Bluesky account. Your existing profile is your starting point.'],
            ['2', 'Put your work together', 'Add a little about yourself, display your projects, and choose the work that tells your story.'],
            ['3', 'Make your introduction', 'Publish your portfolio and share it with the world. Your information stays connected to your PDS.'],
          ].map(([number, title, body]) => (
            <article key={number}>
              <span className="flex h-[clamp(2.5rem,5vw,3.25rem)] w-[clamp(2.5rem,5vw,3.25rem)] items-center justify-center rounded-full border border-beige bg-warm-gray text-[clamp(1.1rem,2vw,1.5rem)] font-medium text-taupe">
                {number}
              </span>
              <h3 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-[clamp(0.9rem,1.2vw,1.125rem)] font-bold">{title}</h3>
              <p className="mt-[clamp(0.5rem,1vw,0.875rem)] max-w-[19rem] text-[clamp(0.8rem,0.9vw,0.9rem)] leading-relaxed text-taupe">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 md:px-10 lg:px-12 pb-[clamp(2rem,4vw,4rem)]">
        <div className="grid gap-[clamp(1.5rem,4vw,3rem)] rounded-[clamp(1rem,3vw,1.75rem)] border border-ink bg-warm-gray p-[clamp(1.25rem,4vw,3rem)] md:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-label uppercase text-taupe">A little more context</p>
            <h2 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-[clamp(1.75rem,3.5vw,2.5rem)] tracking-[-0.03em]">Good questions.</h2>
            <p className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-body text-taupe">AT Protocol, PDS, what is all this stuff?</p>
            <p className="text-body text-taupe">Here's the short version.</p>
          </div>
          <div className="w-full max-w-[35rem] space-y-[clamp(1rem,2vw,1.5rem)] md:ml-auto">
            {[
              ['What is ATFolio?', 'A portfolio maker for presenting your work, built on AT Protocol. Combine different kinds of creative projects in one space.'],
              ['Why do I sign in with Bluesky?', 'Bluesky uses AT Protocol too, so you can use your existing account to get started with ATFolio.'],
              ['What is a PDS, exactly?', 'Your personal data server is where your AT Protocol account stores information. ATFolio keeps your portfolio information there, under your account, rather than owning it for you.'],
            ].map(([question, answer]) => (
              <div key={question}>
                <h3 className="text-[clamp(0.9rem,1.2vw,1.125rem)] font-bold">{question}</h3>
                <p className="mt-[clamp(0.4rem,0.75vw,0.65rem)] text-[clamp(0.8rem,0.9vw,0.9rem)] leading-relaxed text-taupe">{answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-tl-[clamp(2rem,8vw,5rem)] border border-ink bg-warm-gray py-[clamp(1.25rem,2.25vw,2rem)]">
        <div className="mx-auto mt-[clamp(0.5rem,1vw,1rem)] mb-[clamp(0.5rem,1vw,1rem)] flex w-full max-w-7xl flex-col items-start justify-between gap-[clamp(1rem,2.5vw,2rem)] px-4 md:px-10 lg:px-12 md:flex-row md:items-end">
          <div>
            <p className="text-label uppercase text-taupe">Made by you. Owned by you.</p>
            <h2 className="mt-[clamp(0.75rem,1.5vw,1.25rem)] text-[clamp(1.5rem,2.8vw,3.25rem)] font-bold tracking-[-0.04em]">Make a portfolio that's all yours.</h2>
            <p className="mt-[clamp(0.5rem,1vw,0.875rem)] text-body text-taupe">Your work deserves a place that's truly yours.</p>
          </div>
          <div className="text-left md:text-right">
            <PortfolioLink
              className="inline-flex items-center gap-[clamp(0.4rem,0.75vw,0.65rem)] rounded-full bg-ink px-[clamp(1rem,2vw,1.5rem)] py-[clamp(0.6rem,1vw,0.8rem)] text-label text-white dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800"
            >
              Create your portfolio with Bluesky <ArrowUpRight size={12} />
            </PortfolioLink>
            <p className="mt-[clamp(0.5rem,1vw,0.875rem)] text-label text-taupe">Connect your account. Bring your work.</p>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 md:px-10 lg:px-12 py-[clamp(2rem,4vw,4rem)]">
        <div>
          <p className="text-body font-bold">ATFolio</p>
          <p className="mt-[clamp(0.25rem,0.5vw,0.5rem)] text-label text-taupe">A portfolio maker built on AT Protocol.</p>
        </div>
        <p className="text-label text-taupe">Your work. Your information. Your space.</p>
      </footer>
    </main>
  )
}
