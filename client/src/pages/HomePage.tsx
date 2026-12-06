import { type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { useAuth } from '../auth/auth-context.ts'

function PortfolioLink({ className, children }: { className: string; children: ReactNode }) {
  const auth = useAuth()

  if (auth.status !== 'signed-in') {
    return (
      <Link to="/login" className={className}>
        {children}
      </Link>
    )
  }

  const handle = auth.session.handle === 'handle.invalid' ? auth.session.did : auth.session.handle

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
    <main className="flex-1 text-ink">
      <section className="mx-auto w-full max-w-[90rem] px-6 pt-6 md:px-8">
        <div className="relative grid items-start gap-8 pb-6 md:grid-cols-[3fr_2fr]">
          <img
            src="/landing_cloud.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 left-[-4%] z-0 w-[80%] max-w-[40%] select-none"
          />
          <div className="relative z-10 pt-4">
            <p className="mb-3 text-label uppercase text-taupe">A space for everything you make</p>
            <h1 className="max-w-[620px] text-[3rem] leading-[0.95] tracking-[-0.055em]">
              Your projects.
              <br />
              Your portfolio. Yours.
            </h1>
          </div>
          <div className="relative z-10 md:pt-9 md:pl-10">
            <h2 className="max-w-[330px] text-[1.2rem] leading-tight">
              Meet <span className="font-bold">ATFolio</span>. A portfolio maker built on AT Protocol, for all the things you do.
            </h2>
            <p className="mt-3 max-w-[330px] text-[0.75rem] leading-relaxed text-taupe">
              Log in with <span className="font-bold">Bluesky</span>. Bring your work together. Keep your portfolio information in your own hands.
            </p>
          </div>
        </div>

        <div className="relative z-10 mb-7 flex items-center gap-4">
          <PortfolioLink
            className="rounded-full bg-ink px-4 py-1.5 text-[9px] font-medium text-white hover:bg-ink/85"
          >
            Create your portfolio ↗
          </PortfolioLink>
          <span className="text-label text-taupe">Yours by design. Powered by AT Protocol.</span>
        </div>

        <div className="rounded-[18px] border-3 border-ink bg-surface px-5 py-5 md:px-7 mt-16">
          <div className="-mx-5 -mt-5 flex items-center justify-between rounded-t-[17px] border-b border-warm-gray bg-warm-gray px-4 py-2 text-[7px] text-taupe md:-mx-7">
            <span>↗ johndoe.bsky.social / portfolio</span>
            <span>YOUR PROJECTS, IN ALL MEDIAS</span>
          </div>
          <div className="flex items-start justify-between pt-4">
            <div>
              <p className="text-[11px] font-semibold">John Doe</p>
              <p className="mt-2 text-[5px] uppercase tracking-[0.14em] text-taupe">
                VIDEO GAME DESIGNER + DEVELOPER
              </p>
            </div>
            <div className="hidden gap-5 text-[7px] text-taupe md:flex">
              <span>Work</span><span>About</span><span>Let's talk ↗</span>
            </div>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-[1.15fr_1fr_1fr]">
            <div>
              <h3 className="max-w-[80%] text-[clamp(24px,2vw,36px)] leading-[0.95] font-bold tracking-[-0.04em]">
                Good things
                <br />come in many
                <br />shapes.
              </h3>
              <p className="mt-3 text-[clamp(12px,0.9vw,16px)] leading-relaxed text-taupe">
                3D models, SFX, and little game loops.
                <br />A collection of my video game work.
              </p>
              <span className="mt-4 inline-block rounded-full border border-warm-gray px-3 py-1.5 text-[clamp(6px,0.5vw,9px)]">
                Open to work on new games ↗
              </span>
            </div>
            <div>
              <article className="aspect-[1.9] rounded-tl-[20px] rounded-br-[20px] rounded-tr-[5px] rounded-bl-[5px] border border-taupe bg-warm-gray p-[clamp(0.75rem,1.25vw,1.5rem)]">
                <div className="flex justify-between text-[clamp(7px,0.6vw,10px)] text-taupe/70"><span>[1]</span><span>↗</span></div>
                <p className="mt-3 max-w-[82%] text-[clamp(14px,1.1vw,17px)] leading-tight text-taupe">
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
                  src="/Sound%20waveform.svg"
                  alt=""
                  aria-hidden="true"
                  className="mx-auto mt-2 h-[clamp(3.5rem,7vw,7rem)] w-full object-contain"
                />
              </article>
              <h4 className="mt-2 text-[clamp(10px,0.8vw,14px)] font-semibold">Serenity</h4>
              <p className="mt-1 text-[clamp(7px,0.55vw,10px)] text-taupe">Fantasy background music / 2026</p>
            </div>
          </div>
          <div className="mt-5 flex justify-between text-[0.6rem] text-taupe">
            <span>A few things I've created.</span>
            <span>Made with ATFolio</span>
          </div>
        </div>
        <div className="flex justify-between pt-3 text-[0.6rem] text-taupe">
          <span className="uppercase">One portfolio. All your different projects.</span>
          <span>A little preview of what you can make ↗</span>
        </div>
      </section>

      <section id="possibilities" className="mx-auto w-full max-w-[90rem] px-6 py-[clamp(2.5rem,4vw,4rem)] md:px-8 mt-12">
        <div className="grid items-end md:grid-cols-2">
          <div>
            <p className="mb-4 text-label uppercase text-taupe">Not working in just one format? Good.</p>
            <h2 className="text-heading leading-tight font-semibold tracking-[-0.03em]">Make room for it all.</h2>
          </div>
          <p className="mt-5 max-w-[300px] text-body leading-relaxed text-taupe md:mt-0 md:ml-auto">
            A home for the finished pieces, the side quests, and everything in between.
          </p>
        </div>
        <div className="mt-7 grid gap-3 md:grid-cols-3">
          {featureCards.map((card, index) => (
            <article
              key={card.title}
              className={`min-h-[clamp(102px,8vw,150px)] rounded-tl-[20px] rounded-br-[20px] rounded-tr-[5px] rounded-bl-[5px] p-[clamp(1rem,1.5vw,1.5rem)] ${
                index === 1
                  ? 'border-3 border-ink bg-warm-gray'
                  : 'border-3 border-beige bg-taupe text-white'
              }`}
            >
              <p className={`text-[clamp(8px,0.6vw,11px)] uppercase ${index === 1 ? 'text-taupe' : 'text-white/75'}`}>
                {index === 0 ? '01 / Mix your media' : index === 1 ? '02 / Make it personal' : '03 / Share your world'}
              </p>
              <h3 className="mt-3 text-[clamp(14px,1vw,18px)] font-medium">{card.title}</h3>
              <p className={`mt-2 max-w-[32rem] text-[clamp(10px,0.75vw,14px)] leading-relaxed ${index === 1 ? 'text-taupe' : 'text-white/80'}`}>
                {card.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="protocol" className="mx-auto w-full max-w-[90rem] px-6 pb-[clamp(2.5rem,4vw,4rem)] md:px-8">
        <div className="grid items-center rounded-tl-[20px] rounded-br-[20px] rounded-tr-[5px] rounded-bl-[5px] border-2 border-ink bg-warm-gray md:grid-cols-[1.15fr_0.85fr]">
          <div className="p-8 md:p-12">
            <p className="text-label uppercase tracking-[0.05em] text-taupe">Built on AT Protocol</p>
            <h2 className="mt-4 text-heading leading-tight font-bold tracking-[-0.04em]">
              Your portfolio.
              <br />Not our property.
            </h2>
            <p className="mt-5 max-w-[390px] text-body leading-relaxed">
              <strong>ATFolio</strong> is a portfolio maker hosted over <strong>ATP</strong> (AT Protocol), the open network behind <strong>Bluesky</strong>.
            </p>
            <p className="mt-3 max-w-[390px] text-body text-taupe">
              Your profile and project information live in your personal data server (PDS), connected to your account.
              ATFolio is where you create and present it. You're the one who owns it.
            </p>
          </div>
          <div className="m-5 ml-0 rounded-[14px] border-3 border-taupe bg-canvas p-5">
            <div className="flex justify-between text-[0.5rem] uppercase text-taupe">
              <span>Your personal data server</span>
            </div>
            <h3 className="mt-4 text-[1rem] font-bold">A portfolio you own.</h3>
            <div className="mt-4 space-y-2 text-[0.75rem]">
              <div className="rounded-md bg-warm-gray px-3 py-2">
                <strong>Your identity</strong><br /><span className="text-taupe">Connected through Bluesky</span>
              </div>
              <div className="rounded-md bg-warm-gray px-3 py-2">
                <strong>Your profile</strong><br /><span className="text-taupe">Your story on your account</span>
              </div>
              <div className="rounded-md bg-warm-gray px-3 py-2">
                <strong>Your projects</strong><br /><span className="text-taupe">Portfolio information you control</span>
              </div>
            </div>
            <p className="mt-3 text-[0.6rem] text-taupe">ATFolio brings it all into view.</p>
          </div>
        </div>
      </section>

      <section id="steps" className="mx-auto w-full max-w-[90rem] px-6 pb-[clamp(2.5rem,4vw,4rem)] md:px-8">
        <p className="text-label uppercase tracking-[0.05em] text-taupe">From “I make things” to “here they are”</p>
        <h2 className="mt-4 text-heading tracking-[-0.03em]">A few easy steps to a space of your own.</h2>
        <div className="mt-8 grid gap-10 md:grid-cols-3">
          {[
            ['1', 'Start with Bluesky', 'Log in through your Bluesky account. Your existing profile is your starting point.'],
            ['2', 'Put your work together', 'Add a little about yourself, display your projects, and choose the work that tells your story.'],
            ['3', 'Make your introduction', 'Publish your portfolio and share it with the world. Your information stays connected to your PDS.'],
          ].map(([number, title, body]) => (
            <article key={number}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-beige bg-warm-gray text-[18px] font-medium text-taupe">
                {number}
              </span>
              <h3 className="mt-5 text-[1rem] font-bold">{title}</h3>
              <p className="mt-3 max-w-[300px] text-[0.75rem] leading-relaxed text-taupe">{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-12 w-full max-w-[90rem] px-6 pb-[clamp(2.5rem,4vw,4rem)] md:px-8">
        <div className="grid gap-10 rounded-[22px] border border-ink bg-warm-gray p-[clamp(1.5rem,4vw,3rem)] md:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-label uppercase text-taupe">A little more context</p>
            <h2 className="mt-4 text-[2.5rem] tracking-[-0.03em]">Good questions.</h2>
            <p className="mt-4 text-body text-taupe">AT Protocol, PDS, what is all this stuff?</p>
            <p className=" text-body text-taupe">Here's the short version.</p>
          </div>
          <div className="ml-auto w-full max-w-[35rem] space-y-6">
            {[
              ['What is ATFolio?', 'A portfolio maker for presenting your work, built on AT Protocol. Combine different kinds of creative projects in one space.'],
              ['Why do I log in with Bluesky?', 'Bluesky uses AT Protocol too, so you can use your existing account to get started with ATFolio.'],
              ['What is a PDS, exactly?', 'Your personal data server is where your AT Protocol account stores information. ATFolio keeps your portfolio information there, under your account, rather than owning it for you.'],
            ].map(([question, answer]) => (
              <div key={question}>
                <h3 className="text-[1rem] font-bold">{question}</h3>
                <p className="mt-2 text-[0.75rem] leading-relaxed text-taupe">{answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-tl-[64px] border border-ink bg-warm-gray py-8 mt-8">
        <div className="mx-auto flex w-full max-w-[90rem] flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-end md:px-8 mt-6 mb-6">
          <div>
            <p className="text-label uppercase text-taupe">Made by you. Owned by you.</p>
            <h2 className="mt-4 text-[2rem] font-bold tracking-[-0.04em]">Make a portfolio that's all yours.</h2>
            <p className="mt-3 text-body text-taupe">Your work deserves a place that's truly yours.</p>
          </div>
          <div className="text-right">
            <PortfolioLink
              className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-label text-white"
            >
              Create your portfolio with Bluesky <ArrowUpRight size={12} />
            </PortfolioLink>
            <p className="mt-3 text-[0.5rem] text-taupe">Connect your account. Bring your work.</p>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-[90rem] items-center justify-between px-6 py-8 md:px-8">
        <div>
          <p className="text-body font-bold">ATFolio</p>
          <p className="mt-1 text-label text-taupe">A portfolio maker built on AT Protocol.</p>
        </div>
        <p className="text-label text-taupe">Your work. Your information. Your space.</p>
      </footer>
    </main>
  )
}
