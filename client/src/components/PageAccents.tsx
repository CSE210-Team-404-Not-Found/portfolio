const accents = [
  { src: '/page-accents/small_orbital_accent.svg', position: 'top-[88vh] left-0 w-30' },
  { src: '/page-accents/cloud_accent.svg', position: 'top-[50vh] right-0 w-25' },
  { src: '/page-accents/large_orbital_accent.svg', position: 'top-[8vh] right-[-25px] w-25' },
  {src: '/page-accents/wide_circle_accent.svg', position: 'top-[18vh] left-0 w-25'},
]

export function PageAccents() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 hidden md:block">
      {accents.map(({ src, position }) => (
        <img key={src} src={src} alt="" className={`absolute h-auto select-none ${position}`} />
      ))}
    </div>
  )
}
